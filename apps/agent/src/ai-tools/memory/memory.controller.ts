import {
  aiToolIdSchema,
  instructionsCopySchema,
  memoryFileNameSchema,
  memoryUpdateSchema,
  type TAiToolId,
  type TInstructionsCopy,
  type TMemoryUpdate,
} from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ZodBody } from '../../common/decorators/zod-validation.decorator.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { MemoryService } from './memory.service.js';

const fileNamePipe = new ZodValidationPipe(memoryFileNameSchema);
const toolPipe = new ZodValidationPipe(aiToolIdSchema);

@Controller()
export class MemoryController {
  constructor(private readonly memoryService: MemoryService) {}

  @Get('ai/instructions')
  findGlobalInstructions() {
    return this.memoryService.findGlobalInstructions();
  }

  @Post('ai/instructions/:tool/open')
  @HttpCode(204)
  openInstructions(@Param('tool', toolPipe) tool: TAiToolId) {
    return this.memoryService.openInstructions(tool);
  }

  @Post('ai/instructions/copies')
  copyInstructions(@ZodBody(instructionsCopySchema) body: TInstructionsCopy) {
    return this.memoryService.copyInstructions(body.tool);
  }

  @Get('projects/:projectId/ai/memory')
  findProjectMemory(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.memoryService.findProjectMemory(projectId);
  }

  @Post('projects/:projectId/ai/memory/open-folder')
  @HttpCode(204)
  openFolder(@Param('projectId', ParseIntPipe) projectId: number) {
    return this.memoryService.openFolder(projectId);
  }

  @Put('projects/:projectId/ai/memory/:fileName')
  @HttpCode(204)
  update(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('fileName', fileNamePipe) fileName: string,
    @ZodBody(memoryUpdateSchema) body: TMemoryUpdate,
  ) {
    return this.memoryService.update(projectId, fileName, body.content);
  }

  @Delete('projects/:projectId/ai/memory/:fileName')
  @HttpCode(204)
  remove(
    @Param('projectId', ParseIntPipe) projectId: number,
    @Param('fileName', fileNamePipe) fileName: string,
  ) {
    return this.memoryService.remove(projectId, fileName);
  }
}
