import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { HttpModule } from '@nestjs/axios';

// Database & Repositories
import { PrismaService } from './infrastructure/database/prisma.service';
import { USER_REPOSITORY } from './domain/repositories/user.repository.interface';
import { PrismaUserRepository } from './infrastructure/database/repositories/prisma-user.repository';
import { REFRESH_TOKEN_REPOSITORY } from './domain/repositories/refresh-token.repository.interface';
import { PrismaRefreshTokenRepository } from './infrastructure/database/repositories/prisma-refresh-token.repository';
import { AUDIT_LOG_REPOSITORY } from './domain/repositories/audit-log.repository.interface';
import { PrismaAuditLogRepository } from './infrastructure/database/repositories/prisma-audit-log.repository';
import { ADMIN_REPOSITORY } from './domain/repositories/admin.repository.interface';
import { PrismaAdminRepository } from './infrastructure/database/repositories/prisma-admin.repository';
import { WORKFLOW_STATS_REPOSITORY } from './domain/repositories/workflow-stats.repository.interface';
import { PrismaWorkflowStatsRepository } from './infrastructure/database/repositories/prisma-workflow-stats.repository';

// Security & Realtime
import { PASSWORD_HASHER } from './application/ports/password-hasher.port';
import { BcryptHasherService } from './infrastructure/security/bcrypt-hasher.service';
import { TOKEN_SERVICE } from './application/ports/token.port';
import { JwtTokenService } from './infrastructure/security/jwt-token.service';
import { AuditLogService } from './application/services/audit-log.service';
import { ImageProcessingService } from './application/services/image-processing.service';
import { AuctionGateway } from './infrastructure/realtime/auction.gateway';
import { STORAGE_SERVICE } from './application/ports/storage.port';
import { S3StorageService } from './infrastructure/storage/s3-storage.service';

// Services - Goods Bidding
import { ItemsService } from './application/services/items.service';
import { BidsService } from './application/services/bids.service';
import { OrdersService } from './application/services/orders.service';
import { AuctionSchedulerService } from './application/services/auction-scheduler.service';
import { AiService } from './application/services/ai.service';

// Use Cases - Auth & Admin & Stats
import { RegisterUserUseCase } from './application/use-cases/auth/register-user.use-case';
import { LoginUserUseCase } from './application/use-cases/auth/login-user.use-case';
import { RefreshTokenUseCase } from './application/use-cases/auth/refresh-token.use-case';
import { GetCurrentUserUseCase } from './application/use-cases/auth/get-current-user.use-case';
import { UpdateProfileUseCase } from './application/use-cases/auth/update-profile.use-case';
import { GetProfileSummaryUseCase } from './application/use-cases/auth/get-profile-summary.use-case';
import { ChangePasswordUseCase } from './application/use-cases/auth/change-password.use-case';
import { GetPlatformStatsUseCase } from './application/use-cases/admin/get-platform-stats.use-case';
import { GetAdminUsersUseCase } from './application/use-cases/admin/get-admin-users.use-case';
import { UpdateUserStatusUseCase } from './application/use-cases/admin/update-user-status.use-case';
import { GetAuditLogsUseCase } from './application/use-cases/admin/get-audit-logs.use-case';
import { GetWorkflowCountsUseCase } from './application/use-cases/stats/get-workflow-counts.use-case';

// Guards
import { JwtAuthGuard } from './presentation/rest/guards/jwt-auth.guard';
import { RolesGuard } from './presentation/rest/guards/roles.guard';

// Controllers
import { HealthController } from './presentation/rest/controllers/health.controller';
import { AuthController } from './presentation/rest/controllers/auth.controller';
import { ItemsController } from './presentation/rest/controllers/items.controller';
import { BidsController } from './presentation/rest/controllers/bids.controller';
import { OrdersController } from './presentation/rest/controllers/orders.controller';
import { AdminController } from './presentation/rest/controllers/admin.controller';
import { WorkflowStatsController } from './presentation/rest/controllers/workflow-stats.controller';
import { AiController } from './presentation/rest/controllers/ai.controller';
import { StorageController } from './presentation/rest/controllers/storage.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    JwtModule.register({
      global: true,
    }),
    ScheduleModule.forRoot(),
    HttpModule,
  ],
  controllers: [
    HealthController,
    AuthController,
    ItemsController,
    BidsController,
    OrdersController,
    AdminController,
    WorkflowStatsController,
    AiController,
    StorageController,
  ],
  providers: [
    PrismaService,
    { provide: USER_REPOSITORY, useClass: PrismaUserRepository },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: PrismaRefreshTokenRepository },
    { provide: AUDIT_LOG_REPOSITORY, useClass: PrismaAuditLogRepository },
    { provide: ADMIN_REPOSITORY, useClass: PrismaAdminRepository },
    { provide: WORKFLOW_STATS_REPOSITORY, useClass: PrismaWorkflowStatsRepository },
    { provide: PASSWORD_HASHER, useClass: BcryptHasherService },
    { provide: TOKEN_SERVICE, useClass: JwtTokenService },
    { provide: STORAGE_SERVICE, useClass: S3StorageService },
    ImageProcessingService,
    AuditLogService,
    AuctionGateway,
    ItemsService,
    BidsService,
    OrdersService,
    AuctionSchedulerService,
    AiService,
    RegisterUserUseCase,
    LoginUserUseCase,
    RefreshTokenUseCase,
    GetCurrentUserUseCase,
    UpdateProfileUseCase,
    GetProfileSummaryUseCase,
    ChangePasswordUseCase,
    GetPlatformStatsUseCase,
    GetAdminUsersUseCase,
    UpdateUserStatusUseCase,
    GetAuditLogsUseCase,
    GetWorkflowCountsUseCase,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [
    PrismaService,
    TOKEN_SERVICE,
    USER_REPOSITORY,
    AUDIT_LOG_REPOSITORY,
    ADMIN_REPOSITORY,
    AuditLogService,
    AuctionGateway,
  ],
})
export class AppModule {}
