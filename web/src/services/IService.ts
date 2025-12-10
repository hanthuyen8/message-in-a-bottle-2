export default interface IService {
    initialize(): Promise<void>;

    destroy(): void;
}
