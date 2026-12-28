import { groupTokensByProject } from './expo-project-groups';

const code = 'PUSH_TOO_MANY_EXPERIENCE_IDS';

describe('groupTokensByProject', () => {
  it('membagi token menurut project', () => {
    const groups = groupTokensByProject(
      { code, details: { '@a/teori': ['t1', 't3'], '@a/praktikum': ['t2'] } },
      ['t1', 't2', 't3'],
    );
    expect(groups).toEqual([['t1', 't3'], ['t2']]);
  });

  it('mengabaikan error lain', () => {
    expect(
      groupTokensByProject({ code: 'TOO_MANY_REQUESTS' }, ['t1']),
    ).toBeNull();
    expect(groupTokensByProject(undefined, ['t1'])).toBeNull();
  });

  it('tidak mengulang bila pembagiannya tidak jelas', () => {
    expect(groupTokensByProject({ code }, ['t1', 't2'])).toBeNull();
    expect(
      groupTokensByProject({ code, details: { '@a/teori': ['t1', 't2'] } }, [
        't1',
        't2',
      ]),
    ).toBeNull();
  });
});
