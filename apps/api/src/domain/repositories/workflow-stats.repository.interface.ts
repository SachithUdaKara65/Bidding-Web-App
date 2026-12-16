export type WorkflowCounts = {
  tenders: number;
  bids: number;
  evaluations: number;
  awards: number;
};

export const WORKFLOW_STATS_REPOSITORY = Symbol('WORKFLOW_STATS_REPOSITORY');

export interface IWorkflowStatsRepository {
  getCounts(): Promise<WorkflowCounts>;
}
