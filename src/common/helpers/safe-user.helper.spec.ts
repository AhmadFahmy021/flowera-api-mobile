import { toOrderCustomer, toSafeUser } from './safe-user.helper';

const user = {
  id: 7,
  name: 'Nadia',
  email: 'nadia@example.com',
  phone_number: '0812',
  avatar: undefined,
  password: 'hash',
  refreshToken: 'token',
  googleId: 'google',
  createdAt: new Date(),
};

describe('safe-user helper', () => {
  it('membuang kolom rahasia', () => {
    const safe = toSafeUser(user);
    expect(safe).not.toHaveProperty('password');
    expect(safe).not.toHaveProperty('refreshToken');
    expect(safe).not.toHaveProperty('googleId');
  });

  it('memberi penjual hanya data pembeli yang dibutuhkan', () => {
    expect(toOrderCustomer(user)).toEqual({
      id: 7,
      name: 'Nadia',
      email: 'nadia@example.com',
      phone_number: '0812',
      avatar: null,
    });
    expect(toOrderCustomer(null)).toBeNull();
  });
});
