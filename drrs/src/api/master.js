import { apiAxiosInstance } from "./handler";
import { logger } from "utils/logger";

export const checkCloseSystem = async (payload) => {
    try {
        const response = await apiAxiosInstance.post("/api/checkCloseSystem", payload);
        return response.data;
    } catch (error) {
        logger.error("checkCloseSystem Error:", error);
        throw error;
    }
};
