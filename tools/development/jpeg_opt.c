/* Lossless DCT coefficient transcode; no pixel re-encoding. Build: cc -O2 jpeg_opt.c -ljpeg -o jpeg_opt */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <jpeglib.h>
int main(int argc,char **argv){
 if(argc!=4 || (strcmp(argv[3],"baseline") && strcmp(argv[3],"progressive")))return 2;
 FILE *in=fopen(argv[1],"rb"),*out=fopen(argv[2],"wb");if(!in||!out)return 3;
 struct jpeg_decompress_struct d;struct jpeg_compress_struct c;struct jpeg_error_mgr e1,e2;
 d.err=jpeg_std_error(&e1);jpeg_create_decompress(&d);jpeg_stdio_src(&d,in);
 for(int n=0;n<16;n++){jpeg_save_markers(&d,JPEG_APP0+n,0xffff);}jpeg_save_markers(&d,JPEG_COM,0xffff);
 if(jpeg_read_header(&d,TRUE)!=JPEG_HEADER_OK)return 4;
 jvirt_barray_ptr *coef=jpeg_read_coefficients(&d);
 c.err=jpeg_std_error(&e2);jpeg_create_compress(&c);jpeg_stdio_dest(&c,out);jpeg_copy_critical_parameters(&d,&c);
 c.optimize_coding=TRUE;c.write_JFIF_header=FALSE;c.write_Adobe_marker=FALSE;
 if(!strcmp(argv[3],"progressive"))jpeg_simple_progression(&c);
 jpeg_write_coefficients(&c,coef);
 for(jpeg_saved_marker_ptr m=d.marker_list;m;m=m->next)jpeg_write_marker(&c,m->marker,m->data,m->data_length);
 jpeg_finish_compress(&c);jpeg_finish_decompress(&d);int warnings=e1.num_warnings+e2.num_warnings;jpeg_destroy_compress(&c);jpeg_destroy_decompress(&d);
 if(fclose(out)||fclose(in)||warnings){return 5;}return 0;
}
