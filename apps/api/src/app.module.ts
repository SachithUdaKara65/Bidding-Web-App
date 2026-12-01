import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { HttpModule } from '@nestjs/axios';

// Database & Repositories
import { PrismaService } from './infrastructure/database/prisma.service';
import { USER_REPOSITORY } from './domain/repositories/user.repository.interface';
import { PrismaUserRepository } from './infrastructure/database/repositories/prisma-user.repository';
import { REFRESH_TOKEN_REPOSITORY } from './domain/repositories/refresh-token.repository.interface';
import { PrismaRefreshTokenRepository } from './infrastructure/database/repositories/prisma-refresh-token.repository';
import { ORGANIZATION_REPOSITORY } from './domain/repositories/organization.repository.interface';
import { PrismaOrganizationRepository } from './infrastructure/database/repositories/prisma-organization.repository';
import { TENDER_REPOSITORY } from './domain/repositories/tender.repository.interface';
import { PrismaTenderRepository } from './infrastructure/database/repositories/prisma-tender.repository';

// Security Ports & Services
import { PASSWORD_HASHER } from './application/ports/password-hasher.port';
import { BcryptHasherService } from './infrastructure/security/bcrypt-hasher.service';
import { TOKEN_SERVICE } from './application/ports/token.port';
import { JwtTokenService } from './infrastructure/security/jwt-token.service';
import {
  AI_RECOMMENDATION_SERVICE,
} from './application/ports/ai-recommendation.port';
import {
  AI_TENDER_ANALYZER_SERVICE,
} from './application/ports/ai-tender-analyzer.port';
import {
  AI_BID_COMPLIANCE_SERVICE,
} from './application/ports/ai-bid-compliance.port';
import { AI_TENDER_ELIGIBILITY_SERVICE } from './application/ports/ai-tender-eligibility.port';

// Use Cases - Auth
import { RegisterUserUseCase } from './application/use-cases/auth/register-user.use-case';
import { LoginUserUseCase } from './application/use-cases/auth/login-user.use-case';
import { RefreshTokenUseCase } from './application/use-cases/auth/refresh-token.use-case';
import { GetCurrentUserUseCase } from './application/use-cases/auth/get-current-user.use-case';

// Use Cases - Organizations
import { CreateOrganizationUseCase } from './application/use-cases/organizations/create-organization.use-case';
import { GetOrganizationUseCase } from './application/use-cases/organizations/get-organization.use-case';
import { UpdateOrganizationUseCase } from './application/use-cases/organizations/update-organization.use-case';

// Use Cases - Tenders
import { CreateDraftTenderUseCase } from './application/use-cases/tenders/create-draft-tender.use-case';
import { UpdateDraftTenderUseCase } from './application/use-cases/tenders/update-draft-tender.use-case';
import { PublishTenderUseCase } from './application/use-cases/tenders/publish-tender.use-case';
import { CancelTenderUseCase } from './application/use-cases/tenders/cancel-tender.use-case';
import { GetBuyerTendersUseCase } from './application/use-cases/tenders/get-buyer-tenders.use-case';
import { GetTenderDetailsUseCase } from './application/use-cases/tenders/get-tender-details.use-case';

// Use Cases - AI
import { GetRecommendationsUseCase } from './application/use-cases/recommendations/get-recommendations.use-case';
import { AnalyzeTenderUseCase } from './application/use-cases/tenders/analyze-tender.use-case';
import { CheckBidComplianceUseCase } from './application/use-cases/bid-compliance/check-bid-compliance.use-case';
import { AssessTenderEligibilityUseCase } from './application/use-cases/tender-eligibility/assess-tender-eligibility.use-case';


// Guards
import { JwtAuthGuard } from './presentation/rest/guards/jwt-auth.guard';
import { RolesGuard } from './presentation/rest/guards/roles.guard';

// Controllers
import { HealthController } from './presentation/rest/controllers/health.controller';
import { AuthController } from './presentation/rest/controllers/auth.controller';
import { OrganizationController } from './presentation/rest/controllers/organization.controller';
import { TenderController } from './presentation/rest/controllers/tender.controller';
import { RecommendationController } from './presentation/rest/controllers/recommendations.controller';
import { TenderAnalyzerController } from './presentation/rest/controllers/tender-analyzer.controller';
import { BidComplianceController } from './presentation/rest/controllers/BidComplianceController';
import { TenderEligibilityController } from './presentation/rest/controllers/tender-eligibility.controller';

// AI Recommendation Adapter
import { FastApiRecommendationAdapter } from './infrastructure/ai/fastapi-recommendation.adapter';
// AI Tender Analyzer Adapter
import { FastApiTenderAnalyzerAdapter } from './infrastructure/ai/fastapi-tenderAnalyzer.adapter';
// AI Bid Compliance Adapter
import { FastApiBidComplianceAdapter } from './infrastructure/ai/fastapi-bid-compliance.adapter';
// AI Tender Eligibility Adapter
import { FastApiTenderEligibilityAdapter } from './infrastructure/ai/fastapi-tender-eligibility.adapter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    JwtModule.register({
      global: true,
    }),
    HttpModule,
  ],
  controllers: [
    HealthController,
    AuthController,
    OrganizationController,
    TenderController,
    RecommendationController,
    TenderAnalyzerController,
    BidComplianceController,
    TenderEligibilityController,
  ],
  providers: [
    PrismaService,
    {
      provide: USER_REPOSITORY,
      useClass: PrismaUserRepository,
    },
    {
      provide: REFRESH_TOKEN_REPOSITORY,
      useClass: PrismaRefreshTokenRepository,
    },
    {
      provide: ORGANIZATION_REPOSITORY,
      useClass: PrismaOrganizationRepository,
    },
    {
      provide: TENDER_REPOSITORY,
      useClass: PrismaTenderRepository,
    },
    {
      provide: PASSWORD_HASHER,
      useClass: BcryptHasherService,
    },
    {
      provide: TOKEN_SERVICE,
      useClass: JwtTokenService,
    },
    {
      provide: AI_RECOMMENDATION_SERVICE,
      useClass: FastApiRecommendationAdapter,
    },
    {
      provide: AI_TENDER_ANALYZER_SERVICE,
      useClass: FastApiTenderAnalyzerAdapter,
    },
    {
      provide: AI_BID_COMPLIANCE_SERVICE,
      useClass: FastApiBidComplianceAdapter,
    },
    {
      provide: AI_TENDER_ELIGIBILITY_SERVICE,
      useClass: FastApiTenderEligibilityAdapter,
    },
    // Auth Use Cases
    RegisterUserUseCase,
    LoginUserUseCase,
    RefreshTokenUseCase,
    GetCurrentUserUseCase,
    // Organization Use Cases
    CreateOrganizationUseCase,
    GetOrganizationUseCase,
    UpdateOrganizationUseCase,
    // Tender Use Cases
    CreateDraftTenderUseCase,
    UpdateDraftTenderUseCase,
    PublishTenderUseCase,
    CancelTenderUseCase,
    GetBuyerTendersUseCase,
    GetTenderDetailsUseCase,
    // Recommendation Use Cases
    GetRecommendationsUseCase,
    // Tender Analyzer Use Cases
    AnalyzeTenderUseCase,
    // Bid Compliance Use Cases
    CheckBidComplianceUseCase,
    // Tender Eligibility Use Cases
    AssessTenderEligibilityUseCase,
    // Guards
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [
    PrismaService,
    TOKEN_SERVICE,
    USER_REPOSITORY,
    ORGANIZATION_REPOSITORY,
    TENDER_REPOSITORY,
  ],
})
export class AppModule {}
