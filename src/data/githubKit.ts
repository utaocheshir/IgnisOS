import readmeEn from '../../README.md?raw';
import readmeRu from '../../README.ru.md?raw';
import readmeUa from '../../README.uk.md?raw';
import releaseV03 from '../../RELEASE_v0.3.md?raw';
import buildYml from '../../.github/workflows/build.yml?raw';

export interface RepoFileDef {
  id: string;
  filename: string;
  label: string;
  language: string;
  content: string;
}

export const GITHUB_KIT_FILES: RepoFileDef[] = [
  {
    id: 'release-v03',
    filename: 'RELEASE_v0.3.md',
    label: 'RELEASE_v0.3.md',
    language: 'markdown',
    content: releaseV03,
  },
  {
    id: 'readme-en',
    filename: 'README.md',
    label: 'README.md (EN)',
    language: 'markdown',
    content: readmeEn,
  },
  {
    id: 'readme-ru',
    filename: 'README.ru.md',
    label: 'README.ru.md (RU)',
    language: 'markdown',
    content: readmeRu,
  },
  {
    id: 'readme-uk',
    filename: 'README.uk.md',
    label: 'README.uk.md (UA)',
    language: 'markdown',
    content: readmeUa,
  },
  {
    id: 'gh-workflow',
    filename: '.github/workflows/build.yml',
    label: 'build.yml (GitHub Actions)',
    language: 'yaml',
    content: buildYml,
  },
];
