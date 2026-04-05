export const PROMPT_TEMPLATES = {
  'white-studio': {
    name: 'Studio White',
    emoji: '🤍',
    description: 'Clean white background with soft, realistic shadows.',
    prompt: 'A professional product photography shot of the item on a clean, pure white infinity cove background. Soft studio lighting, realistic soft contact shadows, 8k resolution, minimalist, commercial quality.',
  },
  'living-room': {
    name: 'Minimalist Living Room',
    emoji: '🛋️',
    description: 'Placed on a wooden coffee table in a sunlit modern living room.',
    prompt: 'A lifestyle product photography shot of the item placed on a high-end light oak wooden table. Modern minimalist living room interior in the background, blurred (bokeh), soft natural morning sunlight filtering through windows, cozy atmosphere, 8k resolution.',
  },
  'outdoor-garden': {
    name: 'Serene Garden',
    emoji: '🌿',
    description: 'Surrounded by lush greenery and soft natural light.',
    prompt: 'A product photograph of the item placed on a smooth stone surface in a lush green garden. Soft dappled sunlight through tree leaves, vibrant nature background, elegant and fresh, macro photography style, 8k resolution.',
  },
  'luxury-marble': {
    name: 'Luxury Marble',
    emoji: '✨',
    description: 'Elegant white marble surface with golden accents.',
    prompt: 'A luxury product photography shot of the item placed on a pristine white Calacatta marble surface with subtle gold veining. Soft dramatic side lighting creates elegant shadows, light reflections on marble, high-end editorial look, 8k resolution.',
  },
  'dark-dramatic': {
    name: 'Dark & Dramatic',
    emoji: '🖤',
    description: 'Moody dark background with cinematic rim lighting.',
    prompt: 'A dramatic product photograph of the item against a deep dark charcoal background. Cinematic single source rim lighting from the left creates strong contrast and highlights the product contours. Smoke wisps in background, moody atmosphere, premium brand feel, 8k resolution.',
  },
  'beach-summer': {
    name: 'Summer Beach',
    emoji: '🏖️',
    description: 'Bright tropical beach with golden sand and sunlight.',
    prompt: 'A vibrant lifestyle product shot of the item placed on bright golden tropical beach sand. Crystal clear turquoise ocean in the background, golden hour sunlight, coconut palms, fresh summer energy, vacation mood, 8k resolution.',
  },
  'tech-desk': {
    name: 'Modern Tech Desk',
    emoji: '💻',
    description: 'Sleek modern workspace with technology aesthetic.',
    prompt: 'A minimalist product photograph of the item on a clean matte black desk surface. Modern tech workspace aesthetic, soft LED ambient lighting, subtle bokeh background with tech items, premium cool-toned lighting, Vertu or Apple Store product photography style, 8k resolution.',
  },
  'pastel-flat-lay': {
    name: 'Pastel Flat Lay',
    emoji: '🌸',
    description: 'Soft pastel overhead aerial with styled accessories.',
    prompt: 'A flat lay overhead product photograph of the item arranged on a soft blush pink textured fabric surface. Surrounded by minimal styled props (dried flowers, ribbon, small accessories), soft diffused natural window light, Instagram-worthy composition, 8k resolution.',
  },
  'custom': {
    name: 'Custom Prompt',
    emoji: '✏️',
    description: 'Write your own AI photography prompt.',
    prompt: '', // Filled by user
  },
};

export type TemplateId = keyof typeof PROMPT_TEMPLATES;
