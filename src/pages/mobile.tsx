import { useFollowingStatus } from '~/hooks/twitch';
import render from '~app/render';

const App = () => {
	const { followingStatus } = useFollowingStatus();

	return <div>Mobile {followingStatus}</div>;
};

render(<App />);
