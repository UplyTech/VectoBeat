/** Structured data for a script tag. A "<" in the text cannot end the tag. */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") })
