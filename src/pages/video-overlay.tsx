import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import supabase from '../supabase';

import render from '~app/render';
import { useTwitch } from '~context/twitch';
import { StateEventName, useQuizUpdate } from '~/hooks/useQuizUpdate';

async function sendAnswer(questionId, answer) {
	await supabase.from('viewer_answer').insert({
		answer,
		question_id: questionId,
	});
}

function Question({ question }) {
	useEffect(() => {
		// launchTimer()
		// if end hide timer
	}, []);

	return <div>todo</div>;
}

function LeaderBoard() {
	return 'LeaderBoard';
}

function AnswerReveal(props: { question: unknown }) {
	return 'AnswerReveal';
}

const App = () => {
	const { t } = useTranslation();
	const ut = useTwitch();
	console.log(`ut: `, ut);

	const {
		quizState: { name, data },
	} = useQuizUpdate(`quickiz.${import.meta.env.CHANNEL}`);

	console.log(`type: `, name);

	if (name === StateEventName.QUESTION) {
		return <Question question={data} />;
	}

	if (name === StateEventName.ANSWER_REVEAL) {
		return <AnswerReveal question={data} />;
	}

	if (name === StateEventName.LEADERBOARD) {
		return <LeaderBoard />;
	}

	return t('Waiting for the next question');
};

render(<App />);
