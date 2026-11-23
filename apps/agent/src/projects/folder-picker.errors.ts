import {
  ConflictException,
  NotImplementedException,
  RequestTimeoutException,
} from '@nestjs/common';
import { FolderPickerError } from 'native-folder-picker';

export function toFolderPickerException(error: unknown): unknown {
  if (!(error instanceof FolderPickerError)) return error;

  switch (error.code) {
    case 'ALREADY_OPEN':
      return new ConflictException('A folder picker is already open.');
    case 'TIMEOUT':
      return new RequestTimeoutException(
        'Folder selection timed out. Please try again.',
      );
    case 'UNSUPPORTED':
      return new NotImplementedException(
        'Browsing for a folder only works on Windows. Type the project path instead.',
      );
    case 'FAILED':
      return error;
  }
}
