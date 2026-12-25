/**
 * Astro loader for the projects in `src/content/content.yaml`. It runs when a build or the dev server
 * starts and at every save, so it is also where the whole file is checked (`assertContent`).
 */
import { resolve } from 'node:path';
import type { Loader } from 'astro/loaders';
import { assertContent } from '@core/content/validateContent';
import { projectFileSchema } from '@core/content/types';
import { CONTENT_FILE, readContentFile } from '../../../scripts/content';

export function projectsLoader(): Loader {
  return {
    name: 'hvs-projects',
    load: async ({ store, parseData, renderMarkdown, watcher, logger }) => {
      const sync = async () => {
        const file = readContentFile();
        assertContent(file);
        const entries = await Promise.all(
          projectFileSchema.parse(file.parts.projects).map(async ({ body, ...project }) => ({
            id: project.slug,
            data: await parseData({ id: project.slug, data: project }),
            body,
            rendered: await renderMarkdown(body),
          })),
        );
        store.clear();
        for (const entry of entries) store.set(entry);
      };
      await sync();
      watcher?.add(CONTENT_FILE);
      watcher?.on('change', (changed) => {
        if (resolve(changed) !== CONTENT_FILE) return;
        // a mistake while editing is reported, and the last good version stays on screen
        sync().then(
          () => logger.info('Reloaded content.yaml'),
          (e: unknown) => logger.error(e instanceof Error ? e.message : String(e)),
        );
      });
    },
  };
}
