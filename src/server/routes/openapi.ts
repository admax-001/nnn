import { Hono } from 'hono';
import type { PeanutHonoEnv } from '../env';

export const openapiRoutes = new Hono<PeanutHonoEnv>();

const OPENAPI_SPEC = {
  openapi: '3.1.0',
  info: {
    title: '花生 Peanut Backend API',
    version: '1.0.0',
    description:
      '花生 Peanut 全栈后端接口文档（Hono + Cloudflare Workers + D1 + KV + Queues + 外部图床适配器）。所有新接口统一返回 { success, data, error, requestId }。',
  },
  servers: [{ url: '/api/v1', description: 'API v1 Base Path' }],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'peanut_session' },
      bearerAuth: { type: 'http', scheme: 'bearer' },
    },
    schemas: {
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          data: { nullable: true },
          error: {
            nullable: true,
            type: 'object',
            properties: { code: { type: 'string' }, message: { type: 'string' } },
          },
          requestId: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/auth/status': { get: { tags: ['Auth'], summary: '查询管理员初始化状态与当前登录态' } },
    '/auth/bootstrap': { post: { tags: ['Auth'], summary: '首次原子初始化唯一超级管理员（已有管理员则返回 409）' } },
    '/auth/register': { post: { tags: ['Auth'], summary: '普通用户注册' } },
    '/auth/login': { post: { tags: ['Auth'], summary: '用户/管理员登录（签发 HttpOnly Cookie 与 Bearer Session）' } },
    '/auth/logout': { post: { tags: ['Auth'], summary: '退出登录并吊销 Session' } },
    '/auth/me': { get: { tags: ['Auth'], summary: '获取当前登录用户信息与 RBAC 权限' } },
    '/auth/refresh': { post: { tags: ['Auth'], summary: '使用 refreshToken 轮换会话' } },
    '/events': {
      get: { tags: ['Events'], summary: '分页查询事件列表（搜索、分类、状态、排序）' },
      post: { tags: ['Events'], summary: '创建新事件（需 events:write）' },
    },
    '/events/{id}': {
      get: { tags: ['Events'], summary: '获取事件详情（含时间轴、证据、来源、核查说法、三+一分析与版本）' },
      patch: { tags: ['Events'], summary: '更新或恢复事件（需 events:write）' },
      delete: { tags: ['Events'], summary: '软删除事件（需 events:delete）' },
    },
    '/events/{id}/timeline': {
      get: { tags: ['Timeline'], summary: '查询事件时间轴' },
      post: { tags: ['Timeline'], summary: '新增时间轴节点（区分发生/发布/采集/核验时间）' },
    },
    '/timeline/{id}': {
      patch: { tags: ['Timeline'], summary: '编辑时间轴节点' },
      delete: { tags: ['Timeline'], summary: '软删除时间轴节点' },
    },
    '/contents': { get: { tags: ['Contents'], summary: '内容列表' }, post: { tags: ['Contents'], summary: '新建内容' } },
    '/sources': { get: { tags: ['Sources'], summary: '来源列表（含独立来源组统计）' }, post: { tags: ['Sources'], summary: '新建来源（转载自动标记为非独立）' } },
    '/evidence': { get: { tags: ['Evidence'], summary: '证据列表' }, post: { tags: ['Evidence'], summary: '新增证据' } },
    '/claims': { get: { tags: ['Claims'], summary: '说法核查列表' }, post: { tags: ['Claims'], summary: '新增核查说法' } },
    '/analysis/jobs': {
      post: { tags: ['Analysis'], summary: '创建异步分析任务（支持 idempotencyKey 与 Queues）' },
      get: { tags: ['Analysis'], summary: '查询分析任务队列' },
    },
    '/analysis/jobs/{id}/retry': { post: { tags: ['Analysis'], summary: '重试分析任务' } },
    '/analysis/jobs/{id}/cancel': { post: { tags: ['Analysis'], summary: '取消分析任务' } },
    '/analysis/events/{eventId}/sections/{moduleType}': {
      put: { tags: ['Analysis'], summary: '独立保存三+一分析模块（rumor_inference 强制标记 is_speculation=1）' },
    },
    '/storage/status': { get: { tags: ['Storage'], summary: '查询外部图床连接状态、Token 配置状态（非明文）与统计' } },
    '/storage/test-connection': { post: { tags: ['Storage'], summary: '执行真实 1x1 PNG 上传探针测试（需 storage:manage）' } },
    '/storage/upload/image': { post: { tags: ['Storage'], summary: '上传单张图片到外部图床并记录 D1 元数据' } },
    '/storage/upload/video': { post: { tags: ['Storage'], summary: '上传视频到外部图床并记录 D1 元数据' } },
    '/storage/upload/multiple': { post: { tags: ['Storage'], summary: '批量上传多张图片/视频' } },
    '/storage/files/register': { post: { tags: ['Storage'], summary: '手动登记已存在的白名单外部存储文件 URL' } },
    '/storage/files': { get: { tags: ['Storage'], summary: '从 D1 元数据查询文件列表' } },
    '/storage/files/{id}': { delete: { tags: ['Storage'], summary: '软删除 D1 记录（未配置远端删除 API 时如实说明）' } },
    '/users/me': { get: { tags: ['Users'], summary: '获取个人资料' }, patch: { tags: ['Users'], summary: '更新个人资料' } },
    '/users/me/favorites': { get: { tags: ['Users'], summary: '获取收藏列表' } },
    '/admin/dashboard': { get: { tags: ['Admin'], summary: '管理仪表盘实时 D1 聚合统计与趋势' } },
    '/admin/users': { get: { tags: ['Admin'], summary: '用户与 RBAC 角色列表' } },
    '/admin/storage': { get: { tags: ['Admin'], summary: '后台存储管理视图数据' } },
    '/admin/logs': { get: { tags: ['Admin'], summary: '操作审计、API 用量与系统错误日志' } },
    '/admin/api-stats': { get: { tags: ['Admin'], summary: 'API 调用统计与健康状态' } },
    '/admin/settings': { get: { tags: ['Admin'], summary: '读取非敏感系统设置' }, put: { tags: ['Admin'], summary: '保存非敏感系统设置' } },
  },
};

openapiRoutes.get('/openapi.json', c => {
  return c.json(OPENAPI_SPEC, 200, { 'Cache-Control': 'public, max-age=300' });
});
