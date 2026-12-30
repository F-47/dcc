import { sshPromptAnswerSchema, type TSshPromptAnswer } from '@deveye/shared';
import {
  Controller,
  Delete,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator.js';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import {
  sshQuestionSchema,
  SshPromptsService,
  type TSshQuestion,
} from './ssh-prompts.service.js';

@Controller('ssh-prompts')
export class SshPromptsController {
  constructor(private readonly promptsService: SshPromptsService) {}

  // ssh's helper can't log in: the token of its terminal authenticates it.
  @Public()
  @Post()
  ask(
    @Headers('x-deveye-terminal') sessionId: string | undefined,
    @Headers('x-deveye-terminal-token') token: string | undefined,
    @ZodBody(sshQuestionSchema) question: TSshQuestion,
  ) {
    return this.promptsService.ask({ sessionId, token }, question);
  }

  @Post(':promptId/answer')
  @HttpCode(204)
  answer(
    @Param('promptId', ParseUUIDPipe) promptId: string,
    @ZodBody(sshPromptAnswerSchema) { answer }: TSshPromptAnswer,
  ) {
    this.promptsService.answer(promptId, answer);
  }

  @Delete(':promptId')
  @HttpCode(204)
  cancel(@Param('promptId', ParseUUIDPipe) promptId: string) {
    this.promptsService.cancel(promptId);
  }
}
