'use server';
/**
 * @fileOverview This file defines a Genkit flow for generating context-aware remediation
 *               code snippets and business impact summaries for identified vulnerabilities.
 *
 * - contextAwareRemediationAndImpact - A function that orchestrates the remediation and impact generation.
 * - ContextAwareRemediationAndImpactInput - The input type for the contextAwareRemediationAndImpact function.
 * - ContextAwareRemediationAndImpactOutput - The return type for the contextAwareRemediationAndImpact function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const maxDuration = 120;

// --- Input Schema for the overall flow ---
const ContextAwareRemediationAndImpactInputSchema = z.object({
  scanDataOrCodeSnippet: z.string().describe('The raw security scan data or code snippet where vulnerabilities were identified.'),
  projectLanguage: z.string().describe('The programming language of the project (e.g., "Python", "Node.js", "Java").'),
  identifiedVulnerabilities: z.array(
    z.object({
      description: z.string().describe('A description of the identified vulnerability.'),
      severity: z.enum(['High', 'Medium', 'Low']).describe('The severity of the identified vulnerability.'),
    })
  ).describe('A list of vulnerabilities previously identified from the scan data or code snippet.'),
});

export type ContextAwareRemediationAndImpactInput = z.infer<typeof ContextAwareRemediationAndImpactInputSchema>;

// --- Output Schema for the overall flow ---
const ContextAwareRemediationAndImpactOutputSchema = z.object({
  remediationReports: z.array(
    z.object({
      originalDescription: z.string().describe('The original description of the vulnerability.'),
      severity: z.enum(['High', 'Medium', 'Low']).describe('The severity of the vulnerability.'),
      suggestedFix: z.object({
        code: z.string().describe('A code snippet demonstrating the fix for the vulnerability.'),
        language: z.string().describe('The programming language of the suggested fix, matching the project language.'),
      }).describe('The suggested code fix for the vulnerability.'),
      businessImpact: z.string().describe('A concise one-sentence summary of the business impact of the vulnerability.'),
    })
  ).describe('A list of remediation reports, one for each identified vulnerability.'),
});

export type ContextAwareRemediationAndImpactOutput = z.infer<typeof ContextAwareRemediationAndImpactOutputSchema>;

// --- Input Schema for the individual remediation prompt ---
const RemediationPromptInputSchema = z.object({
  scanDataOrCodeSnippet: z.string().describe('The raw security scan data or code snippet where the vulnerability was identified.'),
  projectLanguage: z.string().describe('The programming language of the project.'),
  vulnerabilityDescription: z.string().describe('The description of the specific vulnerability to address.'),
  vulnerabilitySeverity: z.enum(['High', 'Medium', 'Low']).describe('The severity of the specific vulnerability.'),
});

// --- Output Schema for the individual remediation prompt ---
const RemediationPromptOutputSchema = z.object({
  suggestedFix: z.object({
    code: z.string().describe('A code snippet demonstrating the fix for the vulnerability.'),
    language: z.string().describe('The programming language of the suggested fix, matching the project language.'),
  }).describe('The suggested code fix for the vulnerability.'),
  businessImpact: z.string().describe('A concise one-sentence summary of the business impact of the vulnerability.'),
});

// --- Define the prompt for generating remediation and business impact for a single vulnerability ---
const remediationPrompt = ai.definePrompt({
  name: 'remediationPrompt',
  input: { schema: RemediationPromptInputSchema },
  output: { schema: RemediationPromptOutputSchema },
  prompt: `You are an expert VAPT Lead.
Your task is to provide a code snippet fix and a one-sentence business impact for a *specific* identified vulnerability within the provided scan data or code snippet.
The project is written in {{projectLanguage}}. Ensure the code snippet fix is in this language and includes appropriate code block formatting.

---
Scan Data / Code Snippet:
\`\`\`{{projectLanguage}}
{{{scanDataOrCodeSnippet}}}
\`\`\`

---
Identified Vulnerability:
Description: {{{vulnerabilityDescription}}}
Severity: {{{vulnerabilitySeverity}}}

---
Based on the above, provide the suggested fix and business impact in JSON format.
`,
});

// --- Define the main Genkit flow ---
const contextAwareRemediationAndImpactFlow = ai.defineFlow(
  {
    name: 'contextAwareRemediationAndImpactFlow',
    inputSchema: ContextAwareRemediationAndImpactInputSchema,
    outputSchema: ContextAwareRemediationAndImpactOutputSchema,
  },
  async (input) => {
    // Parallelize the remediation generation to prevent timeouts and improve speed
    const remediationPromises = input.identifiedVulnerabilities.map(async (vuln) => {
      const { output } = await remediationPrompt({
        scanDataOrCodeSnippet: input.scanDataOrCodeSnippet,
        projectLanguage: input.projectLanguage,
        vulnerabilityDescription: vuln.description,
        vulnerabilitySeverity: vuln.severity,
      });

      if (!output) return null;

      return {
        originalDescription: vuln.description,
        severity: vuln.severity,
        suggestedFix: output.suggestedFix,
        businessImpact: output.businessImpact,
      };
    });

    const results = await Promise.all(remediationPromises);
    const remediationReports = results.filter((r): r is NonNullable<typeof r> => r !== null);
    
    return { remediationReports };
  }
);

// --- Exported wrapper function ---
export async function contextAwareRemediationAndImpact(input: ContextAwareRemediationAndImpactInput): Promise<ContextAwareRemediationAndImpactOutput> {
  return contextAwareRemediationAndImpactFlow(input);
}
