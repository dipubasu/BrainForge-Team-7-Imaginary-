import { z } from 'zod';
import * as svc from '../services/metaService.js';
import { asyncHandler } from '../utils/http.js';

const keywordsField = z.union([z.string(), z.array(z.string())]).optional();
const categorySchema = z.object({
  name_en: z.string().min(1).max(120).optional(), name: z.string().min(1).max(120).optional(),
  name_bn: z.string().max(120).optional().nullable(), slug: z.string().min(1).max(80).optional(),
  icon: z.string().max(60).optional().nullable(), color: z.string().max(20).optional(),
  severity_default: z.number().int().min(1).max(5).optional(),
  severity_base: z.number().int().min(0).max(35).optional(),
  sla_hours: z.number().int().positive().optional(),
  responsible_department_id: z.string().optional().nullable(),
  department_id: z.string().optional().nullable(),
  keywords: keywordsField,
});
const departmentSchema = z.object({
  name: z.string().min(1).max(120).optional(), slug: z.string().min(1).max(80).optional(),
  contact_email: z.string().email().optional().nullable(), contact_phone: z.string().max(40).optional().nullable(),
  ward_coverage: z.string().max(500).optional().nullable(),
});
const wardSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  polygon: z.any().optional(), boundary_geojson: z.any().optional(), boundary: z.any().optional(),
  centroid_lat: z.coerce.number().min(-90).max(90).optional(), centroid_lng: z.coerce.number().min(-180).max(180).optional(),
  cleanliness_score: z.number().int().min(0).max(100).optional().nullable(),
});

export const listCategories = asyncHandler(async (_req, res) => res.json(await svc.listCategories()));
export const listDepartments = asyncHandler(async (_req, res) => res.json(await svc.listDepartments()));
export const listWards = asyncHandler(async (_req, res) => res.json(await svc.listWards()));

export const createCategory = asyncHandler(async (req, res) => res.status(201).json(await svc.createCategory(categorySchema.parse(req.body), req.user.id)));
export const updateCategory = asyncHandler(async (req, res) => res.json(await svc.updateCategory(req.params.id, categorySchema.parse(req.body), req.user.id)));
export const deleteCategory = asyncHandler(async (req, res) => res.json(await svc.deleteCategory(req.params.id, req.user.id)));

export const createDepartment = asyncHandler(async (req, res) => res.status(201).json(await svc.createDepartment(departmentSchema.parse(req.body), req.user.id)));
export const updateDepartment = asyncHandler(async (req, res) => res.json(await svc.updateDepartment(req.params.id, departmentSchema.parse(req.body), req.user.id)));
export const deleteDepartment = asyncHandler(async (req, res) => res.json(await svc.deleteDepartment(req.params.id, req.user.id)));

export const createWard = asyncHandler(async (req, res) => res.status(201).json(await svc.createWard(wardSchema.parse(req.body), req.user.id)));
export const updateWard = asyncHandler(async (req, res) => res.json(await svc.updateWard(req.params.id, wardSchema.parse(req.body), req.user.id)));
export const deleteWard = asyncHandler(async (req, res) => res.json(await svc.deleteWard(req.params.id, req.user.id)));

export const geoSearch = asyncHandler(async (req, res) => res.json(await svc.geoSearch(req.query.q || req.query.query)));
export const geoReverse = asyncHandler(async (req, res) => res.json(await svc.geoReverse(Number(req.query.lat), Number(req.query.lng))));
export const divisions = asyncHandler(async (_req, res) => res.json(await svc.divisions()));
export const districts = asyncHandler(async (req, res) => res.json(await svc.districts(req.query.division_slug)));
export const upazilas = asyncHandler(async (req, res) => res.json(await svc.upazilas(req.query.district_slug)));
export const unions = asyncHandler(async (req, res) => res.json(await svc.unions(req.query.upazila_slug)));
export const postOffices = asyncHandler(async (req, res) => res.json(await svc.postOffices(req.query)));
export const tree = asyncHandler(async (_req, res) => res.json(await svc.tree()));
export const feedback = asyncHandler(async (req, res) => res.status(201).json(await svc.feedback(req.user.id, req.body || {})));
