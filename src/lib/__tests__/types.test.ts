import { describe, it, expect } from 'vitest';
import {
	isArrowSign,
	isRoadSign,
	SIGN_TYPE_ROTATIONS,
	CLOSURE_TYPE_LABELS,
	SEVERITY_LABELS,
	CLOSURE_TYPE_COLORS,
	SEVERITY_COLORS,
	GUERNSEY_CENTER,
	GUERNSEY_ZOOM,
	OFFICIAL_DISPUTE_REASON_LABELS
} from '../types';

describe('types', () => {
	describe('isArrowSign', () => {
		it('should return true for arrow signs 101-108', () => {
			expect(isArrowSign(101)).toBe(true);
			expect(isArrowSign(102)).toBe(true);
			expect(isArrowSign(103)).toBe(true);
			expect(isArrowSign(104)).toBe(true);
			expect(isArrowSign(105)).toBe(true);
			expect(isArrowSign(106)).toBe(true);
			expect(isArrowSign(107)).toBe(true);
			expect(isArrowSign(108)).toBe(true);
		});

		it('should return true for arrow signs 111-118', () => {
			expect(isArrowSign(111)).toBe(true);
			expect(isArrowSign(112)).toBe(true);
			expect(isArrowSign(113)).toBe(true);
			expect(isArrowSign(114)).toBe(true);
			expect(isArrowSign(115)).toBe(true);
			expect(isArrowSign(116)).toBe(true);
			expect(isArrowSign(117)).toBe(true);
			expect(isArrowSign(118)).toBe(true);
		});

		it('should return false for road signs 201-205', () => {
			expect(isArrowSign(201)).toBe(false);
			expect(isArrowSign(202)).toBe(false);
			expect(isArrowSign(203)).toBe(false);
			expect(isArrowSign(204)).toBe(false);
			expect(isArrowSign(205)).toBe(false);
		});

		it('should return false for out-of-range values', () => {
			expect(isArrowSign(100)).toBe(false);
			expect(isArrowSign(109)).toBe(false);
			expect(isArrowSign(110)).toBe(false);
			expect(isArrowSign(119)).toBe(false);
			expect(isArrowSign(0)).toBe(false);
			expect(isArrowSign(999)).toBe(false);
		});
	});

	describe('isRoadSign', () => {
		it('should return true for road signs 201-205', () => {
			expect(isRoadSign(201)).toBe(true);
			expect(isRoadSign(202)).toBe(true);
			expect(isRoadSign(203)).toBe(true);
			expect(isRoadSign(204)).toBe(true);
			expect(isRoadSign(205)).toBe(true);
		});

		it('should return false for arrow signs', () => {
			expect(isRoadSign(101)).toBe(false);
			expect(isRoadSign(108)).toBe(false);
			expect(isRoadSign(111)).toBe(false);
			expect(isRoadSign(118)).toBe(false);
		});

		it('should return false for out-of-range values', () => {
			expect(isRoadSign(200)).toBe(false);
			expect(isRoadSign(206)).toBe(false);
			expect(isRoadSign(0)).toBe(false);
			expect(isRoadSign(999)).toBe(false);
		});
	});

	describe('SIGN_TYPE_ROTATIONS', () => {
		it('should have rotations for all arrow signs 101-108', () => {
			expect(SIGN_TYPE_ROTATIONS[101]).toBe(0); // N
			expect(SIGN_TYPE_ROTATIONS[102]).toBe(45); // NE
			expect(SIGN_TYPE_ROTATIONS[103]).toBe(90); // E
			expect(SIGN_TYPE_ROTATIONS[104]).toBe(135); // SE
			expect(SIGN_TYPE_ROTATIONS[105]).toBe(180); // S
			expect(SIGN_TYPE_ROTATIONS[106]).toBe(225); // SW
			expect(SIGN_TYPE_ROTATIONS[107]).toBe(270); // W
			expect(SIGN_TYPE_ROTATIONS[108]).toBe(315); // NW
		});

		it('should have rotations for all arrow signs 111-118', () => {
			expect(SIGN_TYPE_ROTATIONS[111]).toBe(22.5); // NNE
			expect(SIGN_TYPE_ROTATIONS[112]).toBe(67.5); // ENE
			expect(SIGN_TYPE_ROTATIONS[113]).toBe(112.5); // ESE
			expect(SIGN_TYPE_ROTATIONS[114]).toBe(157.5); // SSE
			expect(SIGN_TYPE_ROTATIONS[115]).toBe(202.5); // SSW
			expect(SIGN_TYPE_ROTATIONS[116]).toBe(247.5); // WSW
			expect(SIGN_TYPE_ROTATIONS[117]).toBe(292.5); // WNW
			expect(SIGN_TYPE_ROTATIONS[118]).toBe(337.5); // NNW
		});
	});

	describe('CLOSURE_TYPE_LABELS', () => {
		it('should have labels for all closure types', () => {
			expect(CLOSURE_TYPE_LABELS.accident).toBe('Accident');
			expect(CLOSURE_TYPE_LABELS.tree_down).toBe('Tree Down');
			expect(CLOSURE_TYPE_LABELS.flooding).toBe('Flooding');
			expect(CLOSURE_TYPE_LABELS.event).toBe('Event');
			expect(CLOSURE_TYPE_LABELS.roadworks).toBe('Roadworks');
			expect(CLOSURE_TYPE_LABELS.other).toBe('Other');
		});
	});

	describe('SEVERITY_LABELS', () => {
		it('should have labels for all severity levels', () => {
			expect(SEVERITY_LABELS.low).toBe('Low');
			expect(SEVERITY_LABELS.medium).toBe('Medium');
			expect(SEVERITY_LABELS.high).toBe('High');
		});
	});

	describe('CLOSURE_TYPE_COLORS', () => {
		it('should have colors for all closure types', () => {
			expect(CLOSURE_TYPE_COLORS.accident).toMatch(/^#[0-9a-f]{6}$/i);
			expect(CLOSURE_TYPE_COLORS.tree_down).toMatch(/^#[0-9a-f]{6}$/i);
			expect(CLOSURE_TYPE_COLORS.flooding).toMatch(/^#[0-9a-f]{6}$/i);
			expect(CLOSURE_TYPE_COLORS.event).toMatch(/^#[0-9a-f]{6}$/i);
			expect(CLOSURE_TYPE_COLORS.roadworks).toMatch(/^#[0-9a-f]{6}$/i);
			expect(CLOSURE_TYPE_COLORS.other).toMatch(/^#[0-9a-f]{6}$/i);
		});
	});

	describe('SEVERITY_COLORS', () => {
		it('should have colors for all severity levels', () => {
			expect(SEVERITY_COLORS.low).toMatch(/^#[0-9a-f]{6}$/i);
			expect(SEVERITY_COLORS.medium).toMatch(/^#[0-9a-f]{6}$/i);
			expect(SEVERITY_COLORS.high).toMatch(/^#[0-9a-f]{6}$/i);
		});
	});

	describe('GUERNSEY_CENTER', () => {
		it('should be valid coordinates for Jersey', () => {
			const [lng, lat] = GUERNSEY_CENTER;

			// Jersey is roughly at 49.45°N, 2.54°W
			expect(lat).toBeCloseTo(49.4548, 2);
			expect(lng).toBeCloseTo(-2.5853, 2);
		});
	});

	describe('GUERNSEY_ZOOM', () => {
		it('should be a reasonable zoom level for island view', () => {
			expect(GUERNSEY_ZOOM).toBeGreaterThanOrEqual(10);
			expect(GUERNSEY_ZOOM).toBeLessThanOrEqual(15);
		});
	});

	describe('OFFICIAL_DISPUTE_REASON_LABELS', () => {
		it('should have labels for all official dispute reasons', () => {
			expect(OFFICIAL_DISPUTE_REASON_LABELS.road_open).toBe('Road is actually open');
			expect(OFFICIAL_DISPUTE_REASON_LABELS.wrong_dates).toBe('Wrong dates/times');
			expect(OFFICIAL_DISPUTE_REASON_LABELS.wrong_location).toBe('Wrong location');
			expect(OFFICIAL_DISPUTE_REASON_LABELS.other).toBe('Other issue');
		});

		it('should have exactly 4 dispute reasons', () => {
			expect(Object.keys(OFFICIAL_DISPUTE_REASON_LABELS)).toHaveLength(4);
		});

		it('should have user-friendly labels', () => {
			// All labels should be non-empty strings
			Object.values(OFFICIAL_DISPUTE_REASON_LABELS).forEach((label) => {
				expect(typeof label).toBe('string');
				expect(label.length).toBeGreaterThan(0);
			});
		});
	});
});
