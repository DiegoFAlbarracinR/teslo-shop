import { BadRequestException, Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import * as bcrypt from 'bcrypt'
import { LoginUserDto } from './dto/login-user.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>, // Assuming UserRepository is defined and imported
    private readonly jwtService: JwtService, // Assuming JwtService is defined and imported
  ) {}

  async create(createUserDto: CreateUserDto) {
    try {

      const { password, ...userData } = createUserDto;
      const user = this.userRepository.create(
        {
          ...userData,
          password: bcrypt.hashSync(password, 10) // Hashing the password
        }
      );
      await this.userRepository.save(user);
      const { password: _, ...result } = user; // Exclude password from the result
      return {
        result,
        token: this.getJwtToken({ id: user.id }) // Generate JWT token
      };
      
    } catch (error) {
      this.handleDBErrors(error);
    }
  }

  async login(loginUserDto: LoginUserDto) {console.log('loginUser called with:');
    try {
      
      const { password, email } = loginUserDto;
      const user = await this.userRepository.findOne({ 
        where: { email },
        select: { email: true, password: true, id: true } // Select only necessary fields
      });

      if (!user) {
        throw new UnauthorizedException('Invalid credentials (email)');
      }

      if (!bcrypt.compareSync(password, user.password)) {
        throw new UnauthorizedException('Invalid credentials (password)');
      }

      return {
        ...user,
        token: this.getJwtToken({ id: user.id }) // Generate JWT token
      };
      
    } catch (error) {
      this.handleDBErrors(error);
    }
  }

  private handleDBErrors(error: any): never {
    if (error.code === '23505') { // Unique constraint violation
      throw new BadRequestException(error.detail);
    }
    console.log(error);
    throw new InternalServerErrorException('Unexpected error, check server logs');
  }

  private getJwtToken( payload: JwtPayload) {
    const token = this.jwtService.sign(payload);
    return token;
  }

  async checkAuthStatus( user: User ) {
    return {
      ...user,
      token: this.getJwtToken({ id: user.id }) // Generate JWT token
    };
  }

}
