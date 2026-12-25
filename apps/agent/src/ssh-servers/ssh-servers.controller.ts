import { sshServerPayloadSchema, type TSshServerPayload } from '@dcc/shared';
import { Controller, Get, Post } from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { SshServersService } from './ssh-servers.service.js';

@Controller('ssh-servers')
export class SshServersController {
  constructor(private readonly sshServersService: SshServersService) {}

  @Get()
  findAll() {
    return this.sshServersService.findAll();
  }

  @Post()
  create(@ZodBody(sshServerPayloadSchema) data: TSshServerPayload) {
    return this.sshServersService.create(data);
  }
}
