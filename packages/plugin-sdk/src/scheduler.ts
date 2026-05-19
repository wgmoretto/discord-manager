export interface SchedulerClient {
  cron(name: string, expression: string): Promise<void>;
  cancel(name: string): Promise<void>;
}
