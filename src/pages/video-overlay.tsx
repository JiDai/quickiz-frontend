import render from '~app/render';

import { Box, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup } from '@mui/material';

import { useEffect } from 'react';

import supabase from '../supabase';
import { useTwitch } from '~context/twitch';
import { t } from '~/lang';
import { useQuizUpdate } from '~/hooks/useQuizUpdate';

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

	return (
		<Box alignItems={'flex-end'} height="100vh" display={'flex'} justifyContent={'center'}>
			<FormControl>
				<FormLabel id="demo-radio-buttons-group-label">{question.label}</FormLabel>

				<RadioGroup
					aria-labelledby="demo-radio-buttons-group-label"
					defaultValue="female"
					name="radio-buttons-group"
					onChange={(e) => {
						sendAnswer(question.id, e.target.value);
						// setHightlightAnswer
					}}
				>
					{question.answer1 && (
						<FormControlLabel
							value={question.answer1}
							control={<Radio />}
							label={question.answer1}
						/>
					)}
					{question.answer2 && (
						<FormControlLabel
							value={question.answer2}
							control={<Radio />}
							label={question.answer2}
						/>
					)}
					{question.answer3 && (
						<FormControlLabel
							value={question.answer3}
							control={<Radio />}
							label={question.answer3}
						/>
					)}
					{question.answer4 && (
						<FormControlLabel
							value={question.answer4}
							control={<Radio />}
							label={question.answer4}
						/>
					)}
				</RadioGroup>
			</FormControl>
		</Box>
	);
}

function LeaderBoard() {
	return 'LeaderBoard';
}

function AnswerReveal(props: { question: unknown }) {
	return 'AnswerReveal';
}

const App = () => {
	const ut = useTwitch();
	console.log(`ut: `, ut);

	const {
		quizState: { name, data },
	} = useQuizUpdate(`quickiz.${import.meta.env.CHANNEL}`);

	console.log(`type: `, name);

	if (name === 'question') {
		return <Question question={data} />;
	}

	if (name === 'answer-reveal') {
		return <AnswerReveal question={data} />;
	}

	if (name === 'leaderboard') {
		return <LeaderBoard />;
	}

	return t('Waiting for the next question');
};

render(<App />);
