export interface JungArchetype {
	id: string;
	num: string;
	pt: string;
	en: string;
	summaryPt: string;
	summaryEn: string;
}

export const JUNG_ARCHETYPES: readonly JungArchetype[] = [
	{
		id: 'innocent',
		num: '01',
		pt: 'O Inocente',
		en: 'The Innocent',
		summaryPt: 'Busca pureza, otimismo e simplicidade. Transmite confiança genuína e leveza.',
		summaryEn: 'Driven by optimism, purity, and simplicity. Radiates genuine trust and ease.'
	},
	{
		id: 'sage',
		num: '02',
		pt: 'O Sábio',
		en: 'The Sage',
		summaryPt: 'Valoriza conhecimento, verdade e clareza. Guia decisões com inteligência e método.',
		summaryEn: 'Guided by truth, wisdom, and clarity. Leads through insight and analysis.'
	},
	{
		id: 'hero',
		num: '03',
		pt: 'O Herói',
		en: 'The Hero',
		summaryPt: 'Supera desafios com coragem, técnica e determinação. Inspira ação e conquista.',
		summaryEn: 'Overcomes challenges with courage, skill, and grit. Inspires bold action.'
	},
	{
		id: 'magician',
		num: '04',
		pt: 'O Mago',
		en: 'The Magician',
		summaryPt: 'Transforma ideias em experiências memoráveis. Une visão criativa e execução precisa.',
		summaryEn: 'Turns vision into reality. Blends imagination with transformative execution.'
	},
	{
		id: 'jester',
		num: '05',
		pt: 'O Comediante',
		en: 'The Jester',
		summaryPt: 'Quebra a seriedade com humor, carisma e espontaneidade. Conecta pela alegria.',
		summaryEn: 'Breaks convention with wit, warmth, and spontaneity. Connects through joy.'
	},
	{
		id: 'lover',
		num: '06',
		pt: 'O Amante',
		en: 'The Lover',
		summaryPt: 'Desperta desejo, proximidade e estética apurada. Valoriza conexão sensorial.',
		summaryEn: 'Evokes passion, intimacy, and refined aesthetics. Values sensory connection.'
	},
	{
		id: 'explorer',
		num: '07',
		pt: 'O Explorador',
		en: 'The Explorer',
		summaryPt: 'Desbrava novos caminhos com liberdade e autenticidade. Move-se pela descoberta.',
		summaryEn: 'Charts new territory with freedom and authenticity. Driven by discovery.'
	},
	{
		id: 'everyman',
		num: '08',
		pt: 'O Cara Comum',
		en: 'The Everyman',
		summaryPt: 'Aproxima pessoas com empatia, verdade e pertencimento. Sem barreiras ou artifícios.',
		summaryEn: 'Builds belonging through empathy, honesty, and grounded relatability.'
	},
	{
		id: 'rebel',
		num: '09',
		pt: 'O Rebelde',
		en: 'The Rebel',
		summaryPt: 'Desafia padrões e provoca mudança real. Tem voz forte e postura independente.',
		summaryEn: 'Challenges norms and sparks change. Carries a bold, independent voice.'
	},
	{
		id: 'creator',
		num: '10',
		pt: 'O Criador',
		en: 'The Creator',
		summaryPt: 'Dá forma ao inédito através de expressão, ofício e originalidade.',
		summaryEn: 'Shapes original ideas into lasting form through craft and imagination.'
	},
	{
		id: 'caregiver',
		num: '11',
		pt: 'O Prestativo',
		en: 'The Caregiver',
		summaryPt: 'Protege, acolhe e antecipa necessidades. Constrói relações de cuidado constante.',
		summaryEn: 'Protects, supports, and anticipates needs. Builds enduring trust through care.'
	},
	{
		id: 'ruler',
		num: '12',
		pt: 'O Governante',
		en: 'The Ruler',
		summaryPt: 'Estabelece padrão, ordem e liderança. Representa solidez, autoridade e controle.',
		summaryEn: 'Sets the standard with order and leadership. Embodies authority and stability.'
	}
] as const;
