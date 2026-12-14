import { Injectable, NotFoundException, Inject } from '@nestjs/common';
import {
  TENDER_REPOSITORY,
  ITenderRepository,
} from '../../../domain/repositories/tender.repository.interface';
import { TenderDto, TenderStatus } from '@procurement/shared-types';

@Injectable()
export class GetPublicTenderDetailsUseCase {
  constructor(
    @Inject(TENDER_REPOSITORY)
    private readonly tenderRepository: ITenderRepository
  ) {}

  async execute(id: string): Promise<TenderDto> {
    const details = await this.tenderRepository.findWithDetails(id);
    if (!details) {
      throw new NotFoundException('Tender not found');
    }

    // Never expose DRAFT tenders to the public
    if (details.tender.status === TenderStatus.DRAFT) {
      throw new NotFoundException('Tender not found or not yet published');
    }

    const t = details.tender;
    const now = new Date();
    const closedRetentionStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const isActiveStatus =
      t.status === TenderStatus.PUBLISHED ||
      t.status === TenderStatus.OPEN_FOR_BIDDING;
    const isWithinPublicRetention =
      t.submissionDeadline >= closedRetentionStart &&
      (t.submissionDeadline >= now ? isActiveStatus : true);

    if (!isWithinPublicRetention) {
      throw new NotFoundException('Tender not found or no longer publicly available');
    }

    return {
      id: t.id,
      title: t.title,
      description: t.description,
      category: t.category,
      estimatedBudget: t.estimatedBudget,
      status: t.status,
      submissionDeadline: t.submissionDeadline.toISOString(),
      openingDate: t.openingDate.toISOString(),
      buyerOrgId: t.buyerOrgId,
      buyerOrg: details.buyerOrg,
      documents: details.documents.map((d) => ({
        id: d.id,
        fileName: d.fileName,
        fileUrl: d.fileUrl,
        fileType: d.fileType,
        fileSize: d.fileSize,
        uploadedAt: d.uploadedAt.toISOString(),
      })),
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    };
  }
}
