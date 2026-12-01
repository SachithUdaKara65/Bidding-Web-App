
import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';

import { FileInterceptor } from '@nestjs/platform-express';

import { AnalyzeTenderUseCase } from '../../../application/use-cases/tenders/analyze-tender.use-case';

import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

@ApiTags('AI Tender Analyzer')
@ApiBearerAuth('JWT-auth')
@Controller('tender-analyzer')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TenderAnalyzerController {
  constructor(
    private readonly analyzeTenderUseCase: AnalyzeTenderUseCase,
  ) {}

  @Post('analyze')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Analyze a tender document using AI',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Tender document analyzed successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid file or unsupported document format',
  })
  async analyzeTender(
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a tender document');
    }

    const extension = file.originalname
      .split('.')
      .pop()
      ?.toLowerCase();

    if (!['pdf', 'docx'].includes(extension ?? '')) {
      throw new BadRequestException(
        'Only PDF and DOCX files are supported',
      );
    }

    return this.analyzeTenderUseCase.execute(file);
  }
}
