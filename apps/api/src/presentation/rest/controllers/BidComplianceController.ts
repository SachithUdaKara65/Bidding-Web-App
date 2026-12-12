
import {
  BadRequestException,
  Body,
  Controller,
  Param,
  HttpCode,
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

import { CheckBidComplianceUseCase } from '../../../application/use-cases/bid-compliance/check-bid-compliance.use-case';

import {
  BidComplianceRequest,
} from '../../../application/ports/ai-bid-compliance.port';

import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

@ApiTags('AI Bid Compliance Checker')
@ApiBearerAuth('JWT-auth')
@Controller('bid-compliance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BidComplianceController {
  constructor(
    private readonly checkBidComplianceUseCase: CheckBidComplianceUseCase,
  ) {}

  @Post('bids/:bidId/check')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Check bid compliance using AI',
    description:
      'Compare a submitted bid document against tender requirements.',
  })
  @ApiParam({
    name: 'bidId',
    description: 'Unique ID of the submitted bid',
  })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['tenderRequirements', 'bidDocumentText'],
      properties: {
        tenderRequirements: {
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
        bidDocumentText: {
          type: 'string',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Bid compliance checked successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid compliance request',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  @ApiResponse({
    status: 503,
    description: 'AI service unavailable',
  })
  async checkCompliance(
    @Param('bidId') bidId: string,
    @Body()
    body: Omit<BidComplianceRequest, 'bidId'>,
  ) {
    if (
      !body.tenderRequirements?.length ||
      !body.bidDocumentText?.trim()
    ) {
      throw new BadRequestException(
        'Tender requirements and bid document text are required',
      );
    }

    return this.checkBidComplianceUseCase.execute({
      bidId,
      tenderRequirements: body.tenderRequirements,
      bidDocumentText: body.bidDocumentText,
    });
  }
}
