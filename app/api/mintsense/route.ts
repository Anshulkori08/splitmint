import { NextResponse } from "next/server";
import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(req: Request) {
  const { text } = await req.json();
  if (!text) return NextResponse.json({ error: "Text required" }, { status: 400 });

  const prompt = `
You are an expense parser for a group expense app.
Given a natural language message, extract:

- description (string)
- amount (number, in the currency mentioned or assume INR)
- date (ISO date string or null)
- payerName (string)
- participantNames (array of strings, including payer if mentioned)
- splitMode: "equal" | "custom" | "percentage"
- customSplits or percentageSplits if needed.

Return ONLY valid JSON.

Message: "${text}"
`;

  const resp = await client.responses.create({
    model: "gpt-4.1-mini",
    input: prompt,
  });

  // You may need to inspect resp.output_text for exact property name
  const content = resp.output[0].content[0]?.text?.value ?? "{}";
  return NextResponse.json(JSON.parse(content));
}