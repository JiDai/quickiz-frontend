import { useQuery } from '@tanstack/react-query';
import backend from '~/lib/backend';

type Streamer = {
	is_premium: boolean;
};

export function useStreamer() {
	const { data, isLoading } = useQuery<Streamer>({
		queryKey: ['streamer'],
		queryFn: () => backend.get('/api/streamer').then((res) => res.data),
		staleTime: 5 * 60 * 1000,
	});

	return { is_premium: data?.is_premium ?? false, isLoading };
}
