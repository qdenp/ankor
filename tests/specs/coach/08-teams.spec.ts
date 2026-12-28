import * as allure from 'allure-js-commons';
import { test } from '../../fixtures';
import { checkDeletedTeamIsGone, checkInactiveTeam, checkNewTeamHasNoSportField } from '../../helpers/team-cases';

/** 08 — Teams для Coach: те же проверки, что у owner (tests/helpers/team-cases.ts), в основной организации */
test.describe('Coach Team Tests', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('coach');
  });

  /** 71852 Create team non lacrose (расхождение — в helper) */
  test('new team form has no sport field', async ({ page }) => {
    await allure.allureId('71852');
    await checkNewTeamHasNoSportField(page, 'coach');
  });

  /** 71854 Create inactive */
  test('should create an inactive team', async ({ page }) => {
    await allure.allureId('71854');
    await checkInactiveTeam(page, 'coach');
  });

  /** 71855 Delete team */
  test('deleted team disappears from Teams and from the Easy Join team choice', async ({ page }) => {
    await allure.allureId('71855');
    await checkDeletedTeamIsGone(page, 'coach');
  });
});
