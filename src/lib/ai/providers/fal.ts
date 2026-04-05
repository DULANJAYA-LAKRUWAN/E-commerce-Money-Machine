export async function generateWithFal(imageUrl: string, prompt: string) {
  try {
    const response = await fetch("https://fal.run/fal-ai/flux/dev/image-to-image", {
      method: "POST",
      headers: {
        "Authorization": `Key ${process.env.FAL_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: imageUrl,
        prompt: prompt,
        image_size: "square",
        num_inference_steps: 28,
        guidance_scale: 3.5,
        sync_mode: true,
      }),
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`FAL AI request failed: ${errorData.detail || response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.images || data.images.length === 0) {
      throw new Error("FAL AI returned no images");
    }

    return data.images[0].url as string;
  } catch (error) {
    console.error("FAL AI generation failed:", error);
    throw error;
  }
}
