import render from '~app/render';

import { Box, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup } from '@mui/material';

import { useFollowingStatus } from '~/hooks/twitch';
import { useEffect, useState } from 'react';

import supabase from '../supabase';
import { useTwitch } from '~context/twitch';

async function sendAnswer(questionId, answer) {
	await supabase.from('viewer_answer').insert({
		answer,
		question_id: questionId,
	});
}

const App = () => {
	const { followingStatus } = useFollowingStatus();
	const [question, setCurrentQuestion] = useState(null);
	const [quizz, setQuizz] = useState(null);
	const ut = useTwitch();
	console.log('ut: ', ut);

	useEffect(() => {
		async function loadQuizz() {
			const { data: quizz } = await supabase.from('quizz').select();
			setQuizz(quizz[0]);

			const { data: question } = await supabase
				.from('question')
				.select()
				.eq('id', quizz[0].current_question_id);

			console.log('question: ', question);
			if (question) {
				setCurrentQuestion(question[0]);
			}
		}
		loadQuizz();
	}, []);

	if (!question) return 'En attente de la question';
	return (
		<Box alignItems={'flex-end'} height="100vh" display={'flex'} justifyContent={'center'}>
			<FormControl>
				<FormLabel id="demo-radio-buttons-group-label">{question.label}</FormLabel>

				<RadioGroup
					aria-labelledby="demo-radio-buttons-group-label"
					defaultValue="female"
					name="radio-buttons-group"
					onChange={(e) => {
						setCurrentQuestion(null);
						sendAnswer(question.id, e.target.value);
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
};

render(<App />);
