import type { ComponentType, ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

import { useTwitch } from '~context/twitch';

import { getUser } from '~/api/twitch';
import { StateEventName, useQuizUpdate } from '~/hooks/useQuizUpdate';
import backend from '~/lib/backend';
import supabase from '~/supabase';

import {
	AnswerRevealView,
	JoinScreen,
	LateJoinView,
	LeaderBoardView,
	QuestionView,
	QuizBadge,
	WaitingForNextView,
	WaitingScreen,
} from './components';
import type { Question, ScoringType, ViewerLayout } from './components';

export type ViewerCardProps = { shimmerColor?: string; children: ReactNode };

/**
 * Viewer quiz flow (join, question, reveal, leaderboard), shared by the video
 * overlay and the mobile panel. Each page wraps the screens in its own Card.
 */
export function ViewerApp({
	Card,
	layout,
}: {
	Card: ComponentType<ViewerCardProps>;
	layout: ViewerLayout;
}) {
	const ut = useTwitch();
	const viewerId = ut.authorized?.userId ?? '';

	const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
	// Time remaining (seconds) when viewer clicked their answer — used to compute time_bonus points at reveal time
	const [answerTimeLeft, setAnswerTimeLeft] = useState<number | null>(null);
	const [quizStarted, setQuizStarted] = useState(false);
	// true once the initial HTTP state fetch settles (success or error).
	// Until then we treat any QUESTION event as a potential late join to avoid a
	// race where a Realtime broadcast arrives before the fetch response.
	const [fetchDone, setFetchDone] = useState(false);
	// ID of the question that was already in progress when the viewer opened the overlay.
	// Set once from the initial HTTP fetch — realtime never replays old broadcasts,
	// so this is the only way a mid-session question can reach the viewer.
	const lockedQuestionIdRef = useRef<string | null>(null);
	const scoringTypeRef = useRef<ScoringType>('correct_count');
	const [viewerName, setViewerName] = useState<string>(() => {
		const stored = localStorage.getItem('quickiz_viewer_name');
		if (stored) {
			return stored;
		}
		const generated = `Viewer-${crypto.randomUUID().slice(0, 6)}`;
		localStorage.setItem('quickiz_viewer_name', generated);
		return generated;
	});
	const [isJoined, setIsJoined] = useState<boolean>(() => Twitch.ext.viewer.isLinked);
	const [isLinked, setIsLinked] = useState<boolean>(() => Twitch.ext.viewer.isLinked);

	// Last JWT held while playing under a random pseudo. Twitch issues a new
	// opaque id on identity share: the backend needs this token to move the
	// answers sent under the old id to the new one.
	const previousTokenRef = useRef<string | null>(null);

	// Twitch re-fires onAuthorized (new JWT, ut.authorized changes) when the viewer
	// grants identity sharing — viewer.onChanged only covers subscription changes.
	useEffect(() => {
		if (!Twitch.ext.viewer.isLinked || !Twitch.ext.viewer.id) {
			previousTokenRef.current = ut.authorized?.token ?? null;
			return;
		}
		setIsJoined(true);
		setIsLinked(true);
		getUser(Twitch.ext.viewer.id)
			.then((user) => {
				setViewerName(user.display_name);
				const previousToken = previousTokenRef.current;
				if (previousToken) {
					previousTokenRef.current = null;
					return backend.post('/api/quiz/viewer-name', {
						viewerName: user.display_name,
						previousToken,
					});
				}
			})
			.catch((err) => console.error('[Quickiz] Failed to resolve viewer name:', err));
	}, [ut.authorized]);

	const handleJoin = () => {
		Twitch.ext.actions.requestIdShare();
		setIsJoined(true);
	};

	// Lets a viewer who declined at join time share their identity later on.
	// The pseudo is swapped by the ut.authorized effect once Twitch confirms.
	const requestIdShare = isLinked ? undefined : () => Twitch.ext.actions.requestIdShare();

	const channelId = ut.authorized?.channelId;
	const {
		quizState: { name, data },
		resync,
	} = useQuizUpdate(`quickiz.${channelId}`);

	// Fetch current state on mount so viewers who arrive mid-session land on the right screen.
	// AbortController cancels the stale first-mount fetch when React Strict Mode
	// unmounts/remounts the component, preventing it from clobbering the fresh fetch.
	useEffect(() => {
		const controller = new AbortController();
		resync(controller.signal)
			.then((state) => {
				if (state.stateName === 'QUESTION') {
					const q = (state.stateData as { question?: { id: string } })?.question;
					if (q) {
						lockedQuestionIdRef.current = q.id;
					}
				}
				setFetchDone(true);
			})
			.catch((err) => {
				if (!controller.signal.aborted) {
					// On genuine failure (not an intentional abort) unblock rendering so
					// the viewer isn't stuck on LateJoinView forever.
					setFetchDone(true);
					console.error('[Quickiz] Failed to fetch initial quiz state:', err);
				}
			});
		return () => controller.abort();
	}, []);

	// Real-time fallback: subscribe to Postgres Changes on this streamer's quiz rows,
	// in case a broadcast is lost.
	//
	// Only the quiz table is watched: every transition (session and broadcast
	// routes) writes question rows first and the quiz row LAST, so the quiz
	// update is the one that guarantees a consistent state. The question table
	// has no streamer_id and can't be filtered server-side — watching it made
	// every viewer refetch on any channel's question change.
	// The 300 ms debounce coalesces the quiz updates of a single transition
	// (e.g. other quizzes reset + active quiz) into one /api/quiz/state fetch.
	//
	// lockedQuestionIdRef is intentionally NOT updated here — it is set once from
	// the initial HTTP fetch and must never be overwritten by re-syncs.
	useEffect(() => {
		if (!fetchDone || !channelId) return;

		let debounceTimer: ReturnType<typeof setTimeout> | null = null;

		const syncState = () => {
			if (debounceTimer) clearTimeout(debounceTimer);
			debounceTimer = setTimeout(() => {
				// ignore errors — next DB change will trigger a new attempt
				resync().catch(() => {});
			}, 300);
		};

		const sub = supabase
			.channel(`quiz-db-changes.${channelId}`)
			.on(
				'postgres_changes',
				{
					event: 'UPDATE',
					schema: 'public',
					table: 'quiz',
					filter: `streamer_id=eq.${channelId}`,
				},
				syncState,
			)
			.subscribe();

		return () => {
			if (debounceTimer) clearTimeout(debounceTimer);
			sub.unsubscribe();
		};
	}, [fetchDone, channelId]);

	// Re-sync on WebSocket reconnect: if the Supabase channel drops and
	// re-establishes, any broadcast sent during the gap would have been missed.
	// A separate lightweight channel subscription detects the reconnect event and
	// re-fetches the current state via HTTP (including IDLE: the quiz may have
	// been stopped during the gap).
	// lockedQuestionIdRef is intentionally NOT updated here.
	useEffect(() => {
		if (!fetchDone || !channelId) return;
		let subscribeCount = 0;
		const sub = supabase.channel(`quiz-reconnect.${channelId}`).subscribe((status) => {
			if (status !== 'SUBSCRIBED') return;
			subscribeCount += 1;
			if (subscribeCount <= 1) return; // skip the initial connection
			resync().catch(() => {
				/* ignore */
			});
		});
		return () => {
			sub.unsubscribe();
		};
	}, [fetchDone, channelId]);

	// Only reset when a genuinely new question starts — not when transitioning to ANSWER_REVEAL
	useEffect(() => {
		if (name === StateEventName.QUESTION) {
			setSelectedAnswer(null);
			setAnswerTimeLeft(null);
		}
	}, [(data as { question?: Question } | undefined)?.question?.id]);

	useEffect(() => {
		if (name === StateEventName.QUESTION) {
			setQuizStarted(true);
		}
	}, [name]);

	// Derive accent color and shimmer from current state
	let accentColor = '#9146ff';
	let shimmerColor: string | undefined;

	if (name === StateEventName.ANSWER_REVEAL) {
		const q = (data as { question?: Question } | undefined)?.question;
		if (!q || selectedAnswer === null) {
			accentColor = '#adadb8';
			shimmerColor = '#adadb8';
		} else if (selectedAnswer === q.good_answer) {
			accentColor = '#23b464';
			shimmerColor = 'linear-gradient(90deg, #23b464, #00d2ff)';
		} else {
			accentColor = '#f04747';
			shimmerColor = 'linear-gradient(90deg, #f04747, #ff9f43)';
		}
	} else if (name === StateEventName.LEADERBOARD) {
		accentColor = '#ffc700';
		shimmerColor = 'linear-gradient(90deg, #ffc700, #ff9f43)';
	}

	// Streamer hid the overlay — nothing is rendered over the video. The mobile
	// panel keeps showing the waiting card: an empty panel would look broken.
	if (name === StateEventName.HIDDEN && layout === 'overlay') {
		return null;
	}

	if (!isJoined) {
		return (
			<Card>
				<JoinScreen onJoin={handleJoin} />
			</Card>
		);
	}

	if (name === StateEventName.QUESTION) {
		const {
			question,
			duration,
			scoringType = 'correct_count',
		} = data as { question: Question; duration: number; scoringType?: ScoringType };
		scoringTypeRef.current = scoringType;
		// Show LateJoinView when:
		//   • The HTTP fetch hasn't settled yet (can't determine late-join status — safer
		//     to block than to let an unverified viewer interact with the question), OR
		//   • The fetch confirmed this question was already running when the viewer opened.
		const joinedLate = !fetchDone || lockedQuestionIdRef.current === question.id;
		if (joinedLate) {
			return (
				<Card>
					<QuizBadge
						viewerName={viewerName}
						color="#adadb8"
						onRequestIdShare={requestIdShare}
					/>
					<LateJoinView />
				</Card>
			);
		}
		return (
			<Card>
				<QuizBadge
					viewerName={viewerName}
					color={accentColor}
					onRequestIdShare={requestIdShare}
				/>
				<QuestionView
					question={question}
					duration={duration}
					viewerId={viewerId}
					viewerName={viewerName}
					selectedAnswer={selectedAnswer}
					layout={layout}
					onAnswer={(index, timeLeft) => {
						setSelectedAnswer(index);
						setAnswerTimeLeft(timeLeft);
					}}
				/>
			</Card>
		);
	}

	if (name === StateEventName.ANSWER_REVEAL) {
		const {
			question,
			scoringType: revealScoringType,
			answerCounts,
		} = data as { question: Question; scoringType?: ScoringType; answerCounts?: number[] };
		const joinedLate = lockedQuestionIdRef.current === question.id;
		if (joinedLate) {
			// Viewer missed this question — show a waiting message (not "in progress"
			// since the question is already over at this point).
			return (
				<Card>
					<QuizBadge
						viewerName={viewerName}
						color="#adadb8"
						onRequestIdShare={requestIdShare}
					/>
					<WaitingForNextView />
				</Card>
			);
		}
		// Compute earned points from fresh ANSWER_REVEAL data so question.points is never stale
		const st = revealScoringType ?? scoringTypeRef.current;
		const earnedPoints =
			selectedAnswer === null
				? null
				: st === 'time_bonus'
					? (answerTimeLeft ?? 0)
					: st === 'weighted'
						? (question.points ?? 1)
						: 1;
		return (
			<Card shimmerColor={shimmerColor}>
				<QuizBadge
					viewerName={viewerName}
					color={accentColor}
					onRequestIdShare={requestIdShare}
				/>
				<AnswerRevealView
					question={question}
					selectedAnswer={selectedAnswer}
					earnedPoints={earnedPoints}
					answerCounts={answerCounts}
					layout={layout}
				/>
			</Card>
		);
	}

	if (name === StateEventName.LEADERBOARD) {
		const { totalQuestions } = data as { totalQuestions: number };
		return (
			<Card shimmerColor={shimmerColor}>
				<LeaderBoardView totalQuestions={totalQuestions} layout={layout} />
			</Card>
		);
	}

	if (!quizStarted || layout === 'mobile') {
		return (
			<Card>
				<QuizBadge
					viewerName={viewerName}
					color={accentColor}
					onRequestIdShare={requestIdShare}
				/>
				<WaitingScreen viewerName={viewerName} />
			</Card>
		);
	}

	return null;
}
