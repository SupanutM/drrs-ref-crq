import { updateIncome } from "api/verify";
import { logger } from "utils/logger";

export const updateIncomeService = async (payload) => {
    try {
        const response = await updateIncome(payload);
        return response;
    } catch (error) {
        logger.error("Service Error (updateIncomeService):", error);
        throw error;
    }
};
