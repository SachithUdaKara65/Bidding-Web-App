
import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';

import { AssessTenderEligibilityUseCase } from '../../../application/use-cases/tender-eligibility/assess-tender-eligibility.use-case';

import {
  TenderEligibilityRequest,
} from '../../../application/ports/ai-tender-eligibility.port';

import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

@ApiTags('AI Tender Eligibility & Risk Assessment')
@ApiBearerAuth('JWT-auth')
@Controller('tender-eligibility')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TenderEligibilityController {
  constructor(
    private readonly assessTenderEligibilityUseCase: AssessTenderEligibilityUseCase,
  ) {}

  @Post('bids/:bidId/assess')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Assess tender eligibility and risk using AI',
    description:
      'Evaluate bidder qualifications against tender eligibility requirements.',
  })
  @ApiParam({
    name: 'bidId',
    description: 'Unique ID of the submitted bid',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: [
        'eligibilityRequirements',
        'bidderProfile',
        'bidDocumentText',
      ],
      properties: {
        eligibilityRequirements: {
          type: 'array',
          items: {
            type: 'object',
            required: ['name', 'description'],
            properties: {
              name: { type: 'string' },
              description: { type: 'string' },
              mandatory: {
                type: 'boolean',
                default: true,
              },
            },
          },
        },
        bidderProfile: {
          type: 'object',
          additionalProperties: true,
        },
        bidDocumentText: {
          type: 'string',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Tender eligibility assessment completed successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid eligibility assessment request',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  @ApiResponse({
    status: 503,
    description: 'AI service unavailable',
  })
  async assessEligibility(
    @Param('bidId') bidId: string,
    @Body()
    body: Omit<TenderEligibilityRequest, 'bidId'>,
  ) {
    if (
      !body.eligibilityRequirements?.length ||
      !body.bidderProfile ||
      !body.bidDocumentText?.trim()
    ) {
      throw new BadRequestException(
        'Eligibility requirements, bidder profile and bid document text are required',
      );
    }

    return this.assessTenderEligibilityUseCase.execute({
      bidId,
      eligibilityRequirements: body.eligibilityRequirements,
      bidderProfile: body.bidderProfile,
      bidDocumentText: body.bidDocumentText,
    });
  }
}
