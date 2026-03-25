export interface SEOMetadata {
	title: string;
	description: string;
	canonical?: string;
	ogType?: 'website' | 'article';
	ogImage?: string;
	twitterCard?: 'summary' | 'summary_large_image';
	keywords?: string[];
	noindex?: boolean;
}

const DEFAULT_SITE_NAME = 'roads.je';
const DEFAULT_DESCRIPTION = 'Live road closures, diversions, and traffic updates for Jersey. View official States of Jersey road works and community-reported incidents.';
const DEFAULT_IMAGE = '/og-image.png';

export function generateMetaTags(metadata: SEOMetadata) {
	const {
		title,
		description = DEFAULT_DESCRIPTION,
		canonical,
		ogType = 'website',
		ogImage = DEFAULT_IMAGE,
		twitterCard = 'summary_large_image',
		keywords = [],
		noindex = false
	} = metadata;

	const fullTitle = title === DEFAULT_SITE_NAME ? title : `${title} | ${DEFAULT_SITE_NAME}`;

	return {
		title: fullTitle,
		description,
		canonical,
		ogType,
		ogImage,
		twitterCard,
		keywords,
		noindex
	};
}

export const DEFAULT_SEO: SEOMetadata = {
	title: DEFAULT_SITE_NAME,
	description: DEFAULT_DESCRIPTION,
	ogType: 'website',
	keywords: [
		'Jersey road closures',
		'Jersey traffic',
		'States of Jersey',
		'road works Jersey',
		'traffic updates',
		'diversions',
		'road conditions'
	]
};
