/** The job is still waiting or being worked on, so its page keeps polling. */
export const isActiveJob = (status: string) => status === 'queued' || status === 'running';
