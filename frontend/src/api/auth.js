import request from './request'

export const adminLogin = data => request.post('/auth/admin/login', data)
export const userLogin = data => request.post('/auth/user/login', data)
export const userRegister = data => request.post('/auth/user/register', data)
export const getProfile = () => request.get('/auth/profile')
export const updateProfile = data => request.put('/auth/profile', data)
export const updatePassword = data => request.put('/auth/password', data)
