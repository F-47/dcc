import { Module } from '@nestjs/common';
import { BuildToolDetector } from './detectors/build-tool.detector.js';
import { FrameworkDetector } from './detectors/framework.detector.js';
import { PackageManagerDetector } from './detectors/package-manager.detector.js';
import { ProjectMetadataService } from './project-metadata.service.js';
import { MonorepoDetector } from './detectors/monorepo.detector.js';
import { LanguageScanner } from './scanners/language.scanner.js';
import { LanguageDetector } from './detectors/language.detector.js';
import { WorkspaceScanner } from './scanners/workspace.scanner.js';

@Module({
  providers: [
    ProjectMetadataService,
    FrameworkDetector,
    PackageManagerDetector,
    BuildToolDetector,
    MonorepoDetector,
    LanguageScanner,
    LanguageDetector,
    WorkspaceScanner,
  ],
  exports: [ProjectMetadataService, PackageManagerDetector],
})
export class ProjectMetadataModule {}
