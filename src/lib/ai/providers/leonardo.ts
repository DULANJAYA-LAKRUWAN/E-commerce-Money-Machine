export async function generateWithLeonardo(imageUrl: string, prompt: string) {
  try {
    const apiKey = process.env.LEONARDO_API_KEY;
    if (!apiKey) throw new Error("Missing LEONARDO_API_KEY in environment");

    // Start Leonardo Generation Job
    const response = await fetch("https://cloud.leonardo.ai/api/rest/v1/generations", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: prompt,
        width: 1024,
        height: 1024,
        num_images: 1,
      }),
    });

    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`Leonardo AI request failed: ${errorData.error || response.statusText}`);
    }

    const data = await response.json();
    const generationId = data.sdGenerationJob.generationId;

    // Polling step (Leonardo processes asynchronously)
    let attempts = 0;
    while (attempts < 20) { // Max 1 minute polling (3s * 20)
      await new Promise(resolve => setTimeout(resolve, 3000));
      const statusRes = await fetch(`https://cloud.leonardo.ai/api/rest/v1/generations/${generationId}`, {
        headers: { "Authorization": `Bearer ${apiKey}` }
      });
      const statusData = await statusRes.json();
      
      const generationStatus = statusData.generations_by_pk.status;
      if (generationStatus === "COMPLETE") {
         return statusData.generations_by_pk.generated_images[0].url;
      }
      if (generationStatus === "FAILED") {
         throw new Error("Leonardo AI generation failed internally.");
      }
      attempts++;
    }
    
    throw new Error("Leonardo AI generation timed out.");
  } catch (error) {
    console.error("Leonardo generation failed:", error);
    throw error;
  }
}
