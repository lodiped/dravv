import projectSlugs from '../../../../static/3d/projects/index.json';
import type { EntryGenerator } from './$types';

export const ssr = false;
export const prerender = true;

export const entries: EntryGenerator = () => {
	return projectSlugs.map((slug) => ({ slug }));
};
