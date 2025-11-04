import { z } from 'zod/index';

export const deleteSchema = z.object({
	id: z.string(),
});
export type DeleteSchema = z.infer<typeof deleteSchema>;
