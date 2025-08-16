import { useFollowingStatus } from '~/hooks/twitch';
import render from '~app/render';

const App = () => {
	const { followingStatus } = useFollowingStatus();

	return <div>Video Component {followingStatus}</div>;
};

render(<App />);
