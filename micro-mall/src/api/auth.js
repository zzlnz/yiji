import request from './request'

export const adminLogin = data => request.post('/auth/admin/login', data)
export const userLogin = data => request.post('/auth/user/login', data)
export const userRegister = data => request.post('/auth/user/register', data)
export const getProfile = () => request.get('/auth/profile')
