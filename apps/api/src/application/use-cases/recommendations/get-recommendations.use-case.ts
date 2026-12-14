import {
  Injectable,
  Inject,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import {
  ORGANIZATION_REPOSITORY,
  IOrganizationRepository,
} from '../../../domain/repositories/organization.repository.interface';

import {
  AI_RECOMMENDATION_SERVICE,
  IAIRecommendationService,
} from '../../ports/ai-recommendation.port';

@Injectable()
export class GetRecommendationsUseCase {
  constructor(
    @Inject(ORGANIZATION_REPOSITORY)
    private readonly organizationRepository: IOrganizationRepository,

    @Inject(AI_RECOMMENDATION_SERVICE)
    private readonly aiRecommendationService: IAIRecommendationService,
  ) {}

  async execute(userId: string, organizationId: string) {
    // 1. Check whether this user belongs to the organization
    const isMember = await this.organizationRepository.isMember(
      userId,
      organizationId,
    );

    if (!isMember) {
      throw new ForbiddenException(
        'You are not a member of this organization',
      );
    }

    // 2. Get the organization
    const organization = await this.organizationRepository.findById(
      organizationId,
    );

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    // 3. Only vendors can receive tender recommendations
    if (!organization.isVendor()) {
      throw new BadRequestException(
        'Recommendations are only available for vendor organizations',
      );
    }

    // 4. Send the vendor organization ID to the AI service
    return this.aiRecommendationService.getRecommendations(
      organization.id,
    );
  }
}