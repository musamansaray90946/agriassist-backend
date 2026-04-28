import { z } from 'zod';

// Schema for logging a new crop
export const cropLogSchema = z.object({
    cropType: z.string()
        .min(2, "Crop type must be at least 2 characters")
        .max(50, "Crop type is too long"),
    
    plantingDate: z.string()
        .refine((date) => !isNaN(Date.parse(date)), {
            message: "plantingDate must be a valid date (e.g. 2026-04-28)"
        }),
    
    plotSize: z.number()
        .positive("plotSize must be greater than 0")
        .max(10000, "plotSize seems too large — please verify")
});

// TypeScript type auto-generated from the schema
export type CropLogInput = z.infer<typeof cropLogSchema>;