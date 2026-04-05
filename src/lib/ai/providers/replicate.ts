import Replicate from "replicate";

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

export async function generateWithReplicate(imageUrl: string, prompt: string) {
  try {
    // Standardizing on SDXL which has reliable image-to-image and won't 422.
    // Also including prompt_strength to honor the input image.
    const output = await replicate.run(
      "stability-ai/sdxl:39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
      {
        input: {
          image: imageUrl,
          prompt: prompt,
          prompt_strength: 0.8,
          num_outputs: 1,
          scheduler: "K_EULER",
          guidance_scale: 7.5,
          high_noise_frac: 0.8
        }
      }
    );

    if (!output || (Array.isArray(output) && output.length === 0)) {
      throw new Error("Replicate returned empty output");
    }

    const resultUrl = Array.isArray(output) ? output[0] : output;
    return resultUrl as string;
  } catch (error) {
    console.error("Replicate generation failed:", error);
    throw error;
  }
}
