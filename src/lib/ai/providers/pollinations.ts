export async function generateWithPollinations(imageUrl: string, prompt: string) {
  try {
    // Pollinations AI is completely free and requires no API key.
    // It's primarily Text-to-Image, but we can encode the prompt to get a 100% free product shot generation!
    
    // We add a random seed to bypass browser cache
    const seed = Math.floor(Math.random() * 1000000);
    const width = 1024;
    const height = 1024;
    
    // Construct the fully free URL
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;
    
    // The beautiful part: The worker will naturally download this URL string into a buffer later,
    // which triggers the generation process on Pollinations servers for free.
    return url;
  } catch (error) {
    console.error("Pollinations generation failed:", error);
    throw error;
  }
}
