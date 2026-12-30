import { sshServerPayloadSchema, type TSshServerPayload } from '@deveye/shared';
import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ZodBody } from '../common/decorators/zod-validation.decorator.js';
import { SshServersService } from './ssh-servers.service.js';

@Controller('ssh-servers')
export class SshServersController {
  constructor(private readonly sshServersService: SshServersService) {}

  @Get()
  findAll() {
    return this.sshServersService.findAll();
  }

  @Get('config-hosts')
  findConfigHosts() {
    return this.sshServersService.findConfigHosts();
  }

  @Get('config-hosts/:host')
  findConfigHost(@Param('host') host: string) {
    return this.sshServersService.findConfigHost(host);
  }

  @Post()
  create(@ZodBody(sshServerPayloadSchema) data: TSshServerPayload) {
    return this.sshServersService.create(data);
  }

  @Put(':serverId')
  update(
    @Param('serverId', ParseIntPipe) serverId: number,
    @ZodBody(sshServerPayloadSchema) data: TSshServerPayload,
  ) {
    return this.sshServersService.update(serverId, data);
  }

  @Delete(':serverId')
  remove(@Param('serverId', ParseIntPipe) serverId: number) {
    return this.sshServersService.remove(serverId);
  }

  @Post(':serverId/connect')
  connect(@Param('serverId', ParseIntPipe) serverId: number) {
    return this.sshServersService.connect(serverId);
  }
}
