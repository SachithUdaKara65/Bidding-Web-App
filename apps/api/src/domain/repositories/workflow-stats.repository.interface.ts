export const WORKFLOW_STATS_REPOSITORY = 'WORKFLOW_STATS_REPOSITORY';

export interface WorkflowCounts {
  items: number;
  bids: number;
  activeAuctions: number;
  soldItems: number;
}

export interface IWorkflowStatsRepository {
  getCounts(): Promise<WorkflowCounts>;
}
