import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, IsPositive, Min } from "class-validator";

export class PaginationDto {
    @ApiProperty({
        default: 10,
        description: 'Number of items to return',
        example: 10,
    })
    @IsOptional()
    @IsPositive()
    @Type( () => Number )
    limit?: number;
    
    @ApiProperty({
        default: 0,
        description: 'Number of items to skip',
        example: 0,
    })
    @IsOptional()
    @Min(0)
    @Type( () => Number )
    offset?: number
}