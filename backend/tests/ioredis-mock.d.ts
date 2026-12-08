// ioredis-mock ships without types; it has the same API as ioredis.
declare module "ioredis-mock" {
    import Redis from "ioredis";
    export default Redis;
}