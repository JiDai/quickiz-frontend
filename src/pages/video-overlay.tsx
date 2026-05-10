import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import supabase from '../supabase';

import render from '~app/render';
import { useTwitch } from '~context/twitch';
import { StateEventName, useQuizUpdate } from '~/hooks/useQuizUpdate';
import '~/i18n/lang';
import '~/styles/globals.css';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Question = {
	id: string;
	title: string;
	answer1: string;
	answer2: string;
	answer3: string | null;
	answer4: string | null;
	good_answer: number; // 0-indexed
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const LABELS = ['A', 'B', 'C', 'D'];

function getAnswers(q: Question): string[] {
	return [q.answer1, q.answer2, q.answer3, q.answer4].filter(Boolean) as string[];
}

// ---------------------------------------------------------------------------
// Question
// ---------------------------------------------------------------------------

function QuestionView({
	question,
	duration,
	viewerId,
	selectedAnswer,
	onAnswer,
}: {
	question: Question;
	duration: number;
	viewerId: string;
	selectedAnswer: number | null;
	onAnswer: (index: number) => void;
}) {
	const { t } = useTranslation();
	const [timeLeft, setTimeLeft] = useState(duration);
	const answers = getAnswers(question);

	useEffect(() => {
		setTimeLeft(duration);
		const interval = setInterval(() => {
			setTimeLeft((prev) => {
				if (prev <= 1) {
					clearInterval(interval);
					return 0;
				}
				return prev - 1;
			});
		}, 1000);
		return () => clearInterval(interval);
	}, [question.id, duration]);

	const isLocked = selectedAnswer !== null || timeLeft === 0;
	const isUrgent = timeLeft <= 5;

	const handleClick = async (index: number) => {
		if (isLocked) return;
		onAnswer(index);
		await supabase.from('viewer_answer').insert({
			answer: index,
			question_id: question.id,
			viewer_id: viewerId,
		});
	};

	return (
		<div className="p-4 space-y-4">
			<div
				className={`text-center text-4xl font-bold tabular-nums transition-colors ${
					isUrgent ? 'text-red-500' : 'text-foreground'
				}`}
			>
				{timeLeft}s
			</div>

			<p className="font-semibold text-base">{question.title}</p>

			<div className="grid grid-cols-2 gap-2">
				{answers.map((answer, i) => {
					const isSelected = selectedAnswer === i;
					return (
						<button
							key={i}
							onClick={() => handleClick(i)}
							disabled={isLocked}
							className={`rounded-lg border px-3 py-4 text-sm text-left transition-colors ${
								isSelected
									? 'border-indigo-500 bg-indigo-500/20 font-semibold'
									: 'border-border bg-card hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed'
							}`}
						>
							<span className="font-bold mr-1">{LABELS[i]}.</span>
							{answer}
						</button>
					);
				})}
			</div>

			{selectedAnswer !== null && (
				<p className="text-center text-sm text-green-600 font-medium">{t('Answer recorded!')}</p>
			)}
			{timeLeft === 0 && selectedAnswer === null && (
				<p className="text-center text-sm text-muted-foreground">{t("Time's up")}</p>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// Answer reveal
// ---------------------------------------------------------------------------

function AnswerRevealView({
	question,
	selectedAnswer,
}: {
	question: Question;
	selectedAnswer: number | null;
}) {
	const { t } = useTranslation();
	const answers = getAnswers(question);
	const isCorrect = selectedAnswer === question.good_answer;

	return (
		<div className="p-4 space-y-4">
			<p className="font-semibold text-base">{question.title}</p>

			<div className="grid grid-cols-2 gap-2">
				{answers.map((answer, i) => {
					const isGood = i === question.good_answer;
					const isWrong = selectedAnswer === i && !isGood;
					return (
						<div
							key={i}
							className={`rounded-lg border px-3 py-4 text-sm ${
								isGood
									? 'border-green-500 bg-green-500/10 text-green-600 font-semibold'
									: isWrong
										? 'border-red-400 bg-red-400/10 text-red-500'
										: 'border-border bg-muted/30 opacity-40'
							}`}
						>
							<span className="font-bold mr-1">{LABELS[i]}.</span>
							{answer}
						</div>
					);
				})}
			</div>

			{selectedAnswer !== null && (
				<p
					className={`text-center text-sm font-semibold ${isCorrect ? 'text-green-600' : 'text-red-500'}`}
				>
					{isCorrect ? `✓ ${t('Correct!')}` : `✗ ${t('Wrong answer')}`}
				</p>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------------

type ViewerScore = { viewerId: string; correct: number };

function LeaderBoardView({ questions }: { questions: Question[] }) {
	const { t } = useTranslation();
	const [scores, setScores] = useState<ViewerScore[]>([]);

	useEffect(() => {
		if (!questions.length) return;
		const questionIds = questions.map((q) => q.id);

		supabase
			.from('viewer_answer')
			.select('*')
			.in('question_id', questionIds)
			.then(({ data }) => {
				if (!data) return;

				const map: Record<string, number> = {};
				for (const row of data) {
					const question = questions.find((q) => q.id === row.question_id);
					if (!question) continue;
					if (!map[row.viewer_id]) map[row.viewer_id] = 0;
					if (row.answer === question.good_answer) map[row.viewer_id]++;
				}

				const sorted = Object.entries(map)
					.map(([viewerId, correct]) => ({ viewerId, correct }))
					.sort((a, b) => b.correct - a.correct);

				setScores(sorted);
			});
	}, [questions]);

	const medals = ['🥇', '🥈', '🥉'];

	return (
		<div className="p-4 space-y-3">
			<h2 className="font-bold text-base text-center">🏆 {t('Leaderboard')}</h2>

			{scores.length === 0 && (
				<p className="text-sm text-muted-foreground text-center py-4">{t('No answers yet')}</p>
			)}

			<ol className="space-y-2">
				{scores.map((s, i) => (
					<li
						key={s.viewerId}
						className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2"
					>
						<span className="w-6 text-center">{medals[i] ?? i + 1}</span>
						<span className="grow text-sm font-mono truncate text-muted-foreground">
							{s.viewerId}
						</span>
						<span className="text-sm font-bold text-green-600">
							{s.correct}/{questions.length}
						</span>
					</li>
				))}
			</ol>
		</div>
	);
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

const App = () => {
	const { t } = useTranslation();
	const ut = useTwitch();
	const viewerId = ut.authorized?.userId ?? '';

	const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);

	const {
		quizState: { name, data },
	} = useQuizUpdate(`quickiz.${ut.authorized?.channelId}`);

	// Reset selected answer on each new question
	useEffect(() => {
		setSelectedAnswer(null);
	}, [(data as { question?: Question } | undefined)?.question?.id]);

	if (name === StateEventName.QUESTION) {
		const { question, duration } = data as { question: Question; duration: number };
		return (
			<QuestionView
				question={question}
				duration={duration}
				viewerId={viewerId}
				selectedAnswer={selectedAnswer}
				onAnswer={setSelectedAnswer}
			/>
		);
	}

	if (name === StateEventName.ANSWER_REVEAL) {
		const { question } = data as { question: Question };
		return <AnswerRevealView question={question} selectedAnswer={selectedAnswer} />;
	}

	if (name === StateEventName.LEADERBOARD) {
		const { questions } = data as { questions: Question[] };
		return <LeaderBoardView questions={questions ?? []} />;
	}

	return (
		<div className="p-4 text-center text-muted-foreground text-sm">
			{t('Waiting for the next question')}
		</div>
	);
};

render(<App />);
