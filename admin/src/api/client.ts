import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { config, getApiBaseUrl } from '../config';
import { ApiResponse, SuccessApiResponse, ErrorApiResponse } from '../types';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    const url = getApiBaseUrl();
    console.log(`🔧 Initializing API client with base URL: ${url}`);
    this.client = axios.create({
      baseURL: url,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        // Hardcoded Bearer token authentication
        'Authorization': `Bearer ${config.adminPassword}`
      }
    });

    // Request interceptor for debugging
    this.client.interceptors.request.use(
      (config) => {
        console.log(`🚀 API Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => {
        console.error('❌ Request Error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for handling errors
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        console.log(`✅ API Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        console.error('❌ Response Error:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.get<ApiResponse<T>>(endpoint);
      return response.data;
    } catch (error: any) {
      return this.handleError(error);
    }
  }

  async post<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.post<ApiResponse<T>>(endpoint, data);
      return response.data;
    } catch (error: any) {
      return this.handleError(error);
    }
  }


  private handleError(error: any): ApiResponse<any> {
    if (error.response?.data) {
      return error.response.data;
    }
    
    return {
      error: {
        code: 'NETWORK_ERROR',
        message: error.message || 'Network error occurred'
      }
    };
  }
}

export const apiClient = new ApiClient();

// Helper functions to check response type
export const isSuccessResponse = <T>(response: ApiResponse<T>): response is SuccessApiResponse<T> => {
  return 'data' in response;
};

export const isErrorResponse = <T>(response: ApiResponse<T>): response is ErrorApiResponse => {
  return 'error' in response;
};