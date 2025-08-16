import { useFollowingStatus } from '~/hooks/twitch';
import render from '~app/render';

const App = () => {
	const { followingStatus } = useFollowingStatus();

	return <div>Panel {followingStatus}</div>;
};

render(<App />);
